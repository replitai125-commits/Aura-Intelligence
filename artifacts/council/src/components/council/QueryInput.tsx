import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface QueryInputProps {
  onSubmit: (query: string) => void;
  isLoading?: boolean;
}

export function QueryInput({ onSubmit, isLoading }: QueryInputProps) {
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [query]);

  return (
    <motion.div 
      className="relative w-full max-w-3xl mx-auto"
      animate={{ 
        scale: isFocused ? 1.01 : 1,
        y: isFocused ? -2 : 0
      }}
      transition={{ duration: 0.2 }}
    >
      <div className={`relative rounded-2xl border bg-card/50 backdrop-blur-sm transition-all duration-300 overflow-hidden ${
        isFocused ? "border-primary/50 shadow-[0_0_30px_rgba(59,130,246,0.15)]" : "border-border/50 hover:border-border"
      }`}>
        <textarea
          ref={textareaRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={handleKeyDown}
          placeholder="Present a complex problem to the AI Council..."
          className="w-full min-h-[80px] bg-transparent px-6 pt-6 pb-16 text-lg outline-none resize-none placeholder:text-muted-foreground/50 text-foreground font-sans"
          disabled={isLoading}
        />
        
        <div className="absolute bottom-3 left-3 right-3 flex justify-between items-center">
          <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono px-3">
            <Sparkles className="h-3.5 w-3.5 text-primary/70" />
            <span>Shift + Enter for new line</span>
          </div>
          
          <Button 
            onClick={handleSubmit} 
            disabled={!query.trim() || isLoading}
            size="icon"
            className="rounded-xl h-10 w-10 transition-all duration-300 data-[disabled=false]:hover:shadow-[0_0_15px_rgba(59,130,246,0.4)]"
          >
            {isLoading ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full"
              />
            ) : (
              <ArrowRight className="h-5 w-5" />
            )}
          </Button>
        </div>
        
        <AnimatePresence>
          {isFocused && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 -z-10 bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 blur-xl pointer-events-none"
            />
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
