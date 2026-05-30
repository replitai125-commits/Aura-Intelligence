import { motion } from "framer-motion";
import { Brain, CheckCircle2, Loader2, Target, Zap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface ModelCardProps {
  label: string;
  content: string;
  assumptions?: string[];
  confidence?: number | null;
  status: "pending" | "streaming" | "complete";
  index: number;
}

const modelConfig: Record<string, { icon: any; colorClass: string; bgClass: string; borderClass: string }> = {
  "Analyst": { icon: Target, colorClass: "text-blue-500", bgClass: "bg-blue-500/10", borderClass: "border-blue-500/20" },
  "Strategist": { icon: Brain, colorClass: "text-purple-500", bgClass: "bg-purple-500/10", borderClass: "border-purple-500/20" },
  "Synthesizer": { icon: Zap, colorClass: "text-emerald-500", bgClass: "bg-emerald-500/10", borderClass: "border-emerald-500/20" },
};

export function ModelCard({ label, content, assumptions = [], confidence, status, index }: ModelCardProps) {
  const config = modelConfig[label] || { icon: Brain, colorClass: "text-gray-500", bgClass: "bg-gray-500/10", borderClass: "border-gray-500/20" };
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.15 }}
      className="h-full flex"
    >
      <Card className={`w-full relative overflow-hidden flex flex-col border transition-all duration-500 ${
        status === "streaming" ? `border-${config.colorClass.split("-")[1]}-500/50 shadow-[0_0_20px_rgba(var(--${config.colorClass.split("-")[1]}-500),0.1)]` : "border-border/50"
      }`}>
        <CardHeader className="pb-3 border-b border-border/40 bg-card/50">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-2">
              <div className={`p-2 rounded-lg ${config.bgClass} ${config.colorClass}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base font-mono font-medium tracking-tight">
                  {label}
                </CardTitle>
                <div className="flex items-center gap-1.5 mt-1">
                  {status === "pending" && (
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <div className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50 animate-pulse" /> Pending
                    </span>
                  )}
                  {status === "streaming" && (
                    <span className={`text-xs ${config.colorClass} flex items-center gap-1`}>
                      <Loader2 className="h-3 w-3 animate-spin" /> Analyzing
                    </span>
                  )}
                  {status === "complete" && (
                    <span className="text-xs text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Complete
                    </span>
                  )}
                </div>
              </div>
            </div>
            
            {confidence !== null && confidence !== undefined && status === "complete" && (
              <Badge variant="outline" className={`font-mono bg-card ${
                confidence > 0.8 ? "text-emerald-400 border-emerald-400/20" : 
                confidence > 0.6 ? "text-amber-400 border-amber-400/20" : 
                "text-red-400 border-red-400/20"
              }`}>
                {(confidence * 100).toFixed(0)}% Conf
              </Badge>
            )}
          </div>
        </CardHeader>
        
        <CardContent className="pt-4 flex-1 flex flex-col">
          <div className="flex-1 text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap font-sans">
            {content || (
              <span className="text-muted-foreground/50 italic">
                {status === "pending" ? "Awaiting input..." : "Initializing thought process..."}
              </span>
            )}
            {status === "streaming" && (
              <motion.span
                animate={{ opacity: [0, 1, 0] }}
                transition={{ repeat: Infinity, duration: 0.8 }}
                className={`inline-block ml-1 w-1.5 h-4 align-middle ${config.bgClass.replace('/10', '')}`}
              />
            )}
          </div>
          
          {assumptions && assumptions.length > 0 && (
            <div className="mt-6 pt-4 border-t border-border/40">
              <h4 className="text-xs font-mono text-muted-foreground mb-2 uppercase tracking-wider flex items-center gap-1">
                Extracted Assumptions
              </h4>
              <ul className="space-y-1.5">
                {assumptions.map((assumption, i) => (
                  <li key={i} className="text-xs text-foreground/80 flex items-start gap-2 bg-muted/30 p-2 rounded-md border border-border/50">
                    <span className="text-muted-foreground mt-0.5">•</span>
                    <span className="flex-1">{assumption}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
        
        {/* Subtle background glow */}
        {status === "streaming" && (
          <div className={`absolute inset-0 pointer-events-none -z-10 bg-gradient-to-b ${config.bgClass} opacity-20`} />
        )}
      </Card>
    </motion.div>
  );
}
