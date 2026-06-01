import { useState } from "react";
import { motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import { Brain, CheckCircle2, Loader2, Target, Zap, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ModelCardProps {
  label: string;
  content: string;
  assumptions?: string[];
  confidence?: number | null;
  status: "pending" | "streaming" | "complete";
  index: number;
}

interface ModelMeta {
  icon: React.ElementType;
  role: string;
  colorClass: string;
  bgClass: string;
  borderClass: string;
  accentClass: string;
}

const MODEL_META: Record<string, ModelMeta> = {
  Analyst: {
    icon: Target,
    role: "Evidence & logic",
    colorClass: "text-sky-500 dark:text-sky-400",
    bgClass: "bg-sky-50 dark:bg-sky-400/10",
    borderClass: "border-sky-200 dark:border-sky-400/20",
    accentClass: "bg-sky-500 dark:bg-sky-400",
  },
  Strategist: {
    icon: Brain,
    role: "Trade-offs & foresight",
    colorClass: "text-violet-500 dark:text-violet-400",
    bgClass: "bg-violet-50 dark:bg-violet-400/10",
    borderClass: "border-violet-200 dark:border-violet-400/20",
    accentClass: "bg-violet-500 dark:bg-violet-400",
  },
  Synthesizer: {
    icon: Zap,
    role: "Cross-domain synthesis",
    colorClass: "text-emerald-500 dark:text-emerald-400",
    bgClass: "bg-emerald-50 dark:bg-emerald-400/10",
    borderClass: "border-emerald-200 dark:border-emerald-400/20",
    accentClass: "bg-emerald-500 dark:bg-emerald-400",
  },
};

const FALLBACK_META: ModelMeta = {
  icon: Brain,
  role: "Analysis",
  colorClass: "text-muted-foreground",
  bgClass: "bg-muted",
  borderClass: "border-border",
  accentClass: "bg-muted-foreground",
};

export function ModelCard({ label, content, assumptions = [], confidence, status, index }: ModelCardProps) {
  const meta = MODEL_META[label] ?? FALLBACK_META;
  const Icon = meta.icon;
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [showFull, setShowFull] = useState(false);

  const PREVIEW_LENGTH = 600;
  const isLong = content.length > PREVIEW_LENGTH;
  const displayContent = isLong && !showFull ? content.slice(0, PREVIEW_LENGTH) + "…" : content;

  const confidencePct = confidence != null ? Math.round(confidence * 100) : null;
  const confidenceColor =
    confidencePct == null ? ""
      : confidencePct >= 80 ? "text-success"
        : confidencePct >= 65 ? "text-warning"
          : "text-destructive";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.12, ease: [0.25, 0.1, 0.25, 1] }}
      className="h-full flex"
    >
      <div className={cn(
        "w-full flex flex-col rounded-xl border bg-card transition-all duration-300 overflow-hidden",
        status === "streaming"
          ? cn("shadow-md", meta.borderClass)
          : "border-border"
      )}>
        {/* Streaming top accent bar */}
        {status === "streaming" && (
          <div className={cn("h-0.5 w-full", meta.accentClass)}>
            <div className={cn("h-full w-1/3 animate-pulse", meta.accentClass)} />
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
          <div className="flex items-center gap-2.5">
            <div className={cn("flex items-center justify-center w-8 h-8 rounded-lg", meta.bgClass)}>
              <Icon className={cn("h-4 w-4", meta.colorClass)} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{label}</span>
                {status === "streaming" && (
                  <span className={cn("flex items-center gap-1 text-xs", meta.colorClass)}>
                    <Loader2 className="h-3 w-3 animate-spin" /> Analyzing
                  </span>
                )}
                {status === "complete" && (
                  <span className="flex items-center gap-1 text-xs text-success">
                    <CheckCircle2 className="h-3 w-3" /> Done
                  </span>
                )}
                {status === "pending" && (
                  <span className="text-xs text-muted-foreground">Pending</span>
                )}
              </div>
              <div className="text-[11px] text-muted-foreground">{meta.role}</div>
            </div>
          </div>

          {confidencePct != null && status === "complete" && (
            <div className={cn("font-mono text-xs font-semibold", confidenceColor)}>
              {confidencePct}%
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 px-4 py-4">
          {status === "pending" ? (
            <div className="space-y-2.5">
              {[80, 65, 90, 55].map((w, i) => (
                <div key={i} className="h-3 rounded-full bg-muted/60 animate-pulse" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-sm leading-relaxed text-foreground/90 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                <ReactMarkdown
                  components={{
                    h1: ({ children }) => <h1 className="text-base font-bold text-foreground mt-3 mb-1.5">{children}</h1>,
                    h2: ({ children }) => <h2 className="text-sm font-bold text-foreground mt-3 mb-1.5">{children}</h2>,
                    h3: ({ children }) => <h3 className="text-sm font-semibold text-foreground mt-2 mb-1">{children}</h3>,
                    p: ({ children }) => <p className="mb-2 leading-relaxed">{children}</p>,
                    strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                    em: ({ children }) => <em className="italic">{children}</em>,
                    ul: ({ children }) => <ul className="list-disc list-outside ml-4 space-y-1 mb-2">{children}</ul>,
                    ol: ({ children }) => <ol className="list-decimal list-outside ml-4 space-y-1 mb-2">{children}</ol>,
                    li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                    code: ({ children }) => <code className="text-xs bg-muted px-1 py-0.5 rounded font-mono text-foreground/80">{children}</code>,
                    blockquote: ({ children }) => <blockquote className="border-l-2 border-border pl-3 text-muted-foreground italic my-2">{children}</blockquote>,
                    hr: () => <hr className="border-border/60 my-3" />,
                  }}
                >
                  {displayContent}
                </ReactMarkdown>
                {status === "streaming" && (
                  <motion.span
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ repeat: Infinity, duration: 0.7 }}
                    className={cn("inline-block ml-0.5 w-0.5 h-4 align-middle rounded-full", meta.accentClass)}
                  />
                )}
              </div>
              {isLong && status === "complete" && (
                <button
                  onClick={() => setShowFull(!showFull)}
                  className={cn("flex items-center gap-1 text-xs font-medium", meta.colorClass, "hover:opacity-80 transition-opacity")}
                >
                  {showFull ? (
                    <><ChevronUp className="h-3 w-3" /> Show less</>
                  ) : (
                    <><ChevronDown className="h-3 w-3" /> Read full response</>
                  )}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Assumptions */}
        {assumptions.length > 0 && status === "complete" && (
          <div className="border-t border-border/60 px-4 py-3">
            <button
              onClick={() => setShowAssumptions(!showAssumptions)}
              className="flex items-center justify-between w-full text-left"
            >
              <span className="text-xs font-medium text-muted-foreground">
                {assumptions.length} assumption{assumptions.length !== 1 ? "s" : ""} extracted
              </span>
              {showAssumptions
                ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              }
            </button>
            {showAssumptions && (
              <motion.ul
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="mt-2 space-y-1.5"
              >
                {assumptions.map((a, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-foreground/80">
                    <span className="text-muted-foreground mt-0.5 shrink-0">·</span>
                    {a}
                  </li>
                ))}
              </motion.ul>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
