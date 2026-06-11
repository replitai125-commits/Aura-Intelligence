import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const EXAMPLE_PROMPTS = [
  "Should I quit my job and go all-in on my startup idea?",
  "I have two job offers — how do I decide which one to take?",
  "Is my business idea actually good, or am I fooling myself?",
  "Should I move to a new city for better opportunities?",
];

const ROTATING_PLACEHOLDERS = [
  "Should I launch this startup?",
  "Which market should I enter first?",
  "What should I charge for my product?",
  "Should I hire this person?",
  "Build vs Buy — what's right for my team?",
  "Should I raise funding or stay bootstrapped?",
  "Which product feature should I prioritize?",
];

interface QueryInputProps {
  onSubmit: (query: string) => void;
  isLoading?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  initialValue?: string;
}

export function QueryInput({ onSubmit, isLoading, placeholder, autoFocus, initialValue }: QueryInputProps) {
  const [query, setQuery] = useState(initialValue ?? "");
  const [isFocused, setIsFocused] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (initialValue !== undefined) {
      setQuery(initialValue);
      textareaRef.current?.focus();
    }
  }, [initialValue]);

  useEffect(() => {
    if (query || isFocused) return;
    const interval = setInterval(() => {
      setPlaceholderIdx(prev => (prev + 1) % ROTATING_PLACEHOLDERS.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [query, isFocused]);

  const handleSubmit = () => {
    if (query.trim() && !isLoading) {
      onSubmit(query.trim());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 220)}px`;
    }
  }, [query]);

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [autoFocus]);

  const charCount = query.length;

  return (
    <div className="space-y-3">
      <motion.div
        animate={{ y: isFocused ? -1 : 0 }}
        transition={{ duration: 0.15 }}
        className="relative w-full"
      >
        <div className={cn(
          "relative rounded-xl border bg-card transition-all duration-200 overflow-hidden",
          isFocused
            ? "border-primary/50 shadow-[0_0_0_3px_hsl(var(--primary)/0.08),0_4px_16px_-4px_hsl(var(--primary)/0.12)]"
            : "border-border shadow-sm hover:border-border/80 hover:shadow-md"
        )}>
          <textarea
            ref={textareaRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder ?? ROTATING_PLACEHOLDERS[placeholderIdx]}
            rows={3}
            className="w-full bg-transparent px-5 pt-5 pb-14 text-base outline-none resize-none placeholder:text-muted-foreground/50 text-foreground leading-relaxed"
            disabled={isLoading}
          />

          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-4 py-3 border-t border-border/40 bg-muted/20">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 text-primary/60" />
                <span className="hidden sm:inline">3 models · parallel analysis</span>
                <span className="sm:hidden">3 models</span>
              </span>
              {charCount > 0 && (
                <span className="font-mono">{charCount}</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground hidden md:block">
                ⏎ Run · Shift+⏎ New line
              </span>
              <button
                onClick={handleSubmit}
                disabled={!query.trim() || isLoading}
                className={cn(
                  "flex items-center justify-center w-9 h-9 rounded-lg transition-all duration-150 font-medium",
                  query.trim() && !isLoading
                    ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm hover:shadow-md"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                )}
              >
                {isLoading
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <ArrowRight className="h-4 w-4" />
                }
              </button>
            </div>
          </div>
        </div>

        {/* Focus glow */}
        <AnimatePresence>
          {isFocused && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 -z-10 rounded-xl bg-primary/5 blur-xl pointer-events-none"
            />
          )}
        </AnimatePresence>
      </motion.div>

      {/* Example prompts */}
      <AnimatePresence>
        {!query && isFocused && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            className="flex flex-wrap gap-2"
          >
            {EXAMPLE_PROMPTS.map((p, i) => (
              <button
                key={i}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setQuery(p);
                }}
                className="text-xs px-2.5 py-1.5 rounded-md border border-border/60 bg-muted/40 text-muted-foreground hover:text-foreground hover:border-primary/30 hover:bg-primary/5 transition-all truncate max-w-[280px]"
              >
                {p}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
