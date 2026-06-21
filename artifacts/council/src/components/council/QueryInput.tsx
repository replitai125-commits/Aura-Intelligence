import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Loader2, Sparkles, Paperclip, X, FileText } from "lucide-react";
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

const ACCEPTED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
];
const MAX_FILE_SIZE = 10 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface QueryInputProps {
  onSubmit: (query: string, file?: File) => void;
  isLoading?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  initialValue?: string;
  fileError?: string | null;
  onFileErrorClear?: () => void;
}

export function QueryInput({
  onSubmit,
  isLoading,
  placeholder,
  autoFocus,
  initialValue,
  fileError,
  onFileErrorClear,
}: QueryInputProps) {
  const [query, setQuery] = useState(initialValue ?? "");
  const [isFocused, setIsFocused] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [localFileError, setLocalFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const validateAndSetFile = (f: File) => {
    setLocalFileError(null);
    onFileErrorClear?.();
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    const validExt = ["pdf", "docx", "png", "jpg", "jpeg"].includes(ext);
    if (!ACCEPTED_TYPES.includes(f.type) && !validExt) {
      setLocalFileError("Unsupported file type. Upload a PDF, DOCX, PNG, or JPG.");
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      setLocalFileError("File too large — maximum is 10 MB.");
      return;
    }
    setFile(f);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) validateAndSetFile(f);
    e.target.value = "";
  };

  const removeFile = () => {
    setFile(null);
    setLocalFileError(null);
    onFileErrorClear?.();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) validateAndSetFile(f);
  };

  const handleSubmit = () => {
    if (query.trim() && !isLoading) {
      onSubmit(query.trim(), file ?? undefined);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const displayError = localFileError ?? fileError ?? null;
  const charCount = query.length;

  return (
    <div className="space-y-3">
      <motion.div
        animate={{ y: isFocused ? -1 : 0 }}
        transition={{ duration: 0.15 }}
        className="relative w-full"
      >
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            "relative rounded-xl border bg-card transition-all duration-200 overflow-hidden",
            isDragging
              ? "border-primary border-dashed bg-primary/5"
              : isFocused
              ? "border-primary/50 shadow-[0_0_0_3px_hsl(var(--primary)/0.08),0_4px_16px_-4px_hsl(var(--primary)/0.12)]"
              : "border-border shadow-sm hover:border-border/80 hover:shadow-md"
          )}
        >
          {isDragging && (
            <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
              <div className="flex items-center gap-2 text-primary text-sm font-medium">
                <Paperclip className="h-4 w-4" />
                Drop file here
              </div>
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder ?? ROTATING_PLACEHOLDERS[placeholderIdx]}
            rows={3}
            className={cn(
              "w-full bg-transparent px-5 pt-5 pb-14 text-base outline-none resize-none placeholder:text-muted-foreground/50 text-foreground leading-relaxed",
              isDragging && "opacity-30"
            )}
            disabled={isLoading}
          />

          {/* Attached file chip */}
          {file && (
            <div className="mx-4 mb-1 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/8 border border-primary/20">
              <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="text-xs font-medium text-foreground truncate flex-1">{file.name}</span>
              <span className="text-xs text-muted-foreground shrink-0">{formatFileSize(file.size)}</span>
              <button
                type="button"
                onClick={removeFile}
                className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-4 py-3 border-t border-border/40 bg-muted/20">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <button
                type="button"
                title="Attach document (PDF, DOCX, or image)"
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex items-center gap-1 px-1.5 py-1 rounded-md transition-colors",
                  file
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
              >
                <Paperclip className="h-3.5 w-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.png,.jpg,.jpeg"
                className="hidden"
                onChange={handleFileChange}
              />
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
                disabled={!query.trim() || !!isLoading}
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

        {/* File error */}
        {displayError && (
          <div className="mt-1.5 px-1 flex items-center gap-1.5 text-xs text-destructive">
            <X className="h-3 w-3 shrink-0" />
            {displayError}
          </div>
        )}

        {/* Drag hint */}
        {!file && !query && !isFocused && (
          <div className="mt-1 px-1 text-[11px] text-muted-foreground/60 text-center">
            Drag & drop a PDF, DOCX, or image to attach a reference document
          </div>
        )}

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
