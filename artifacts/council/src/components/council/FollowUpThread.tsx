import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import { Send, RotateCcw, Loader2, User, Zap, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCredits } from "@/hooks/use-credits";
import type { CouncilSynthesis, ModelResponse } from "@workspace/api-client-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface FollowUpThreadProps {
  sessionId: number;
  originalQuery: string;
  synthesis: CouncilSynthesis;
  modelResponses: ModelResponse[];
  prefillQuestion: string;
  onPrefillConsumed: () => void;
  onRerunCouncil: (question: string) => void;
}

const mdComponents = {
  h1: ({ children }: { children?: React.ReactNode }) => <h1 className="text-sm font-bold text-foreground mt-3 mb-1.5">{children}</h1>,
  h2: ({ children }: { children?: React.ReactNode }) => <h2 className="text-sm font-bold text-foreground mt-3 mb-1.5">{children}</h2>,
  h3: ({ children }: { children?: React.ReactNode }) => <h3 className="text-sm font-semibold text-foreground mt-2 mb-1">{children}</h3>,
  p: ({ children }: { children?: React.ReactNode }) => <p className="mb-2 leading-relaxed last:mb-0">{children}</p>,
  strong: ({ children }: { children?: React.ReactNode }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }: { children?: React.ReactNode }) => <em className="italic">{children}</em>,
  ul: ({ children }: { children?: React.ReactNode }) => <ul className="list-disc list-outside ml-4 space-y-1 mb-2">{children}</ul>,
  ol: ({ children }: { children?: React.ReactNode }) => <ol className="list-decimal list-outside ml-4 space-y-1 mb-2">{children}</ol>,
  li: ({ children }: { children?: React.ReactNode }) => <li className="leading-relaxed">{children}</li>,
  code: ({ children }: { children?: React.ReactNode }) => <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono text-foreground/80">{children}</code>,
  blockquote: ({ children }: { children?: React.ReactNode }) => <blockquote className="border-l-2 border-border pl-3 text-muted-foreground italic my-2">{children}</blockquote>,
};

export function FollowUpThread({
  sessionId, originalQuery, synthesis, modelResponses,
  prefillQuestion, onPrefillConsumed, onRerunCouncil,
}: FollowUpThreadProps) {
  const [history, setHistory] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (prefillQuestion) {
      setInput(prefillQuestion);
      onPrefillConsumed();
      textareaRef.current?.focus();
    }
  }, [prefillQuestion, onPrefillConsumed]);

  useEffect(() => {
    if (history.length > 0 || isStreaming) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [history, streamingContent, isStreaming]);

  const { deductCredits, showGateModal } = useCredits();

  const submit = async () => {
    const question = input.trim();
    if (!question || isStreaming) return;

    const ok = await deductCredits(1);
    if (!ok) { showGateModal(); return; }

    setInput("");
    setError(null);
    setIsStreaming(true);
    setStreamingContent("");

    const historyBeforeThisMessage = [...history];
    setHistory((prev) => [...prev, { role: "user", content: question }]);

    abortRef.current?.abort();
    abortRef.current = new AbortController();

    try {
      const response = await fetch(`/api/council/sessions/${sessionId}/followup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history: historyBeforeThisMessage }),
        signal: abortRef.current.signal,
      });

      if (!response.ok) throw new Error("Request failed");

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader available");

      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          if (!part.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(part.slice(6));
            if (data.type === "chunk") {
              fullContent += data.content;
              setStreamingContent(fullContent);
            } else if (data.type === "done") {
              setHistory((prev) => [...prev, { role: "assistant", content: fullContent }]);
              setStreamingContent("");
              setIsStreaming(false);
            } else if (data.type === "error") {
              setError(data.message ?? "Something went wrong.");
              setIsStreaming(false);
            }
          } catch {
            // ignore parse errors on incomplete chunks
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError("Something went wrong. Please try again.");
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const userMessageIndexFor = (assistantIndex: number): number => {
    for (let i = assistantIndex - 1; i >= 0; i--) {
      if (history[i].role === "user") return i;
    }
    return -1;
  };

  return (
    <div className="space-y-4">
      {/* Conversation thread */}
      <AnimatePresence initial={false}>
        {history.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            {msg.role === "user" ? (
              /* User bubble */
              <div className="flex items-start gap-3 justify-end">
                <div className="max-w-[82%] px-4 py-3 rounded-xl bg-primary/10 border border-primary/20">
                  <p className="text-sm text-foreground leading-relaxed">{msg.content}</p>
                </div>
                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-muted border border-border flex items-center justify-center mt-0.5">
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
              </div>
            ) : (
              /* Assistant response */
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mt-0.5">
                  <Zap className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="rounded-xl border border-border bg-card p-4">
                    <div className="text-sm text-foreground/90 leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                      <ReactMarkdown components={mdComponents}>
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  </div>
                  {/* Re-run full Council button */}
                  {(() => {
                    const userIdx = userMessageIndexFor(i);
                    const userQuestion = userIdx >= 0 ? history[userIdx].content : "";
                    return userQuestion ? (
                      <button
                        onClick={() => onRerunCouncil(userQuestion)}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors ml-0.5"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Re-run full Council on this
                      </button>
                    ) : null;
                  })()}
                </div>
              </div>
            )}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Streaming response */}
      <AnimatePresence>
        {isStreaming && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-start gap-3"
          >
            <div className="flex-shrink-0 w-7 h-7 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mt-0.5">
              <Zap className={cn("h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400", !streamingContent && "animate-pulse")} />
            </div>
            <div className="flex-1 min-w-0">
              {streamingContent ? (
                <div className="rounded-xl border border-emerald-500/20 bg-card p-4">
                  <div className="text-sm text-foreground/90 leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                    <ReactMarkdown components={mdComponents}>
                      {streamingContent}
                    </ReactMarkdown>
                    <span className="inline-block ml-0.5 w-0.5 h-4 bg-emerald-500 align-middle rounded-full animate-pulse" />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 h-7">
                  <div className="h-2 w-2 rounded-full bg-emerald-500/60 animate-bounce [animation-delay:-0.3s]" />
                  <div className="h-2 w-2 rounded-full bg-emerald-500/60 animate-bounce [animation-delay:-0.15s]" />
                  <div className="h-2 w-2 rounded-full bg-emerald-500/60 animate-bounce" />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div ref={threadEndRef} />

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 text-xs text-destructive px-1">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2 items-end">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a follow-up question…"
          disabled={isStreaming}
          rows={2}
          className="flex-1 bg-card border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none resize-none focus:border-primary/50 transition-colors disabled:opacity-50"
        />
        <button
          onClick={submit}
          disabled={!input.trim() || isStreaming}
          className={cn(
            "flex items-center justify-center w-10 h-10 rounded-xl transition-all shrink-0",
            input.trim() && !isStreaming
              ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
              : "bg-muted text-muted-foreground cursor-not-allowed"
          )}
        >
          {isStreaming
            ? <Loader2 className="h-4 w-4 animate-spin" />
            : <Send className="h-4 w-4" />
          }
        </button>
      </div>
      <p className="text-xs text-muted-foreground/60">⏎ Send · Shift+⏎ New line</p>
    </div>
  );
}
