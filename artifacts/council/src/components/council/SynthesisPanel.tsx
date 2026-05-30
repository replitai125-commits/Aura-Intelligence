import { motion } from "framer-motion";
import { 
  CheckCircle2, XCircle, AlertTriangle, Lightbulb, 
  ArrowRight, FileQuestion, MessageSquarePlus, Activity
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { CouncilSynthesis, DecisionOption } from "@workspace/api-client-react";

export interface SynthesisPanelProps {
  synthesis: CouncilSynthesis;
  onFollowUpClick: (query: string) => void;
}

export function SynthesisPanel({ synthesis, onFollowUpClick }: SynthesisPanelProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="w-full space-y-6"
    >
      <Card className="border-primary/30 bg-card overflow-hidden relative shadow-[0_0_40px_rgba(59,130,246,0.05)]">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-accent to-emerald-500" />
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 mb-1">
            <Activity className="h-5 w-5 text-primary" />
            <CardTitle className="text-xl">Council Synthesis</CardTitle>
          </div>
          <CardDescription className="text-base text-foreground/90 font-medium leading-relaxed">
            {synthesis.summary}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Agreements */}
            <div className="space-y-3 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
              <h3 className="font-mono text-sm font-medium text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" /> Consensus Points
              </h3>
              <ul className="space-y-2">
                {synthesis.agreements.map((item: string, i: number) => (
                  <li key={i} className="text-sm flex items-start gap-2 text-foreground/80">
                    <span className="text-emerald-500 mt-0.5">•</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            
            {/* Disagreements */}
            <div className="space-y-3 p-4 rounded-xl border border-amber-500/20 bg-amber-500/5">
              <h3 className="font-mono text-sm font-medium text-amber-400 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" /> Points of Contention
              </h3>
              <ul className="space-y-2">
                {synthesis.disagreements.map((item: string, i: number) => (
                  <li key={i} className="text-sm flex items-start gap-2 text-foreground/80">
                    <span className="text-amber-500 mt-0.5">•</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          
          <Accordion type="single" collapsible className="w-full">
            {/* Unique Insights */}
            <AccordionItem value="insights" className="border-border/50">
              <AccordionTrigger className="hover:no-underline hover:text-primary transition-colors py-3">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-purple-400" />
                  <span className="font-mono text-sm uppercase tracking-wider">Unique Insights</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pb-4">
                <ul className="grid grid-cols-1 gap-2">
                  {synthesis.uniqueInsights.map((insight: string, i: number) => (
                    <li key={i} className="text-sm bg-muted/40 p-3 rounded-lg border border-border/40 text-foreground/80">
                      {insight}
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>

            {/* Decision Matrix */}
            {synthesis.decisionMatrix && synthesis.decisionMatrix.length > 0 && (
              <AccordionItem value="decision-matrix" className="border-border/50">
                <AccordionTrigger className="hover:no-underline hover:text-primary transition-colors py-3">
                  <div className="flex items-center gap-2">
                    <ArrowRight className="h-4 w-4 text-primary" />
                    <span className="font-mono text-sm uppercase tracking-wider">Decision Simulator</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pt-2 pb-4">
                  <div className="rounded-md border border-border/50 overflow-hidden">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow className="border-border/50 hover:bg-transparent">
                          <TableHead className="w-[30%] text-xs font-mono uppercase">If condition...</TableHead>
                          <TableHead className="w-[35%] text-xs font-mono uppercase">Recommendation</TableHead>
                          <TableHead className="text-xs font-mono uppercase">Rationale</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {synthesis.decisionMatrix.map((option: DecisionOption, i: number) => (
                          <TableRow key={i} className="border-border/50 hover:bg-muted/20">
                            <TableCell className="font-medium text-primary/90 text-sm">
                              {option.condition}
                            </TableCell>
                            <TableCell className="text-sm">
                              <Badge variant="outline" className="font-normal bg-primary/5 text-primary border-primary/20 whitespace-normal text-left mb-1">
                                {option.recommendation}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {option.rationale}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </AccordionContent>
              </AccordionItem>
            )}

            {/* Evidence Gaps & Variables */}
            <AccordionItem value="gaps" className="border-border/50">
              <AccordionTrigger className="hover:no-underline hover:text-primary transition-colors py-3">
                <div className="flex items-center gap-2">
                  <FileQuestion className="h-4 w-4 text-orange-400" />
                  <span className="font-mono text-sm uppercase tracking-wider">Gaps & Variables</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pb-4 space-y-6">
                <div>
                  <h4 className="text-xs font-mono text-muted-foreground uppercase mb-2">Evidence Gaps</h4>
                  <ul className="space-y-1.5">
                    {synthesis.evidenceGaps.map((gap: string, i: number) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <XCircle className="h-4 w-4 text-orange-400/70 mt-0.5 shrink-0" />
                        <span className="text-foreground/80">{gap}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-mono text-muted-foreground uppercase mb-2">What would change the answer?</h4>
                  <ul className="space-y-1.5">
                    {synthesis.whatWouldChangeAnswer.map((factor: string, i: number) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <ArrowRight className="h-4 w-4 text-primary/70 mt-0.5 shrink-0" />
                        <span className="text-foreground/80">{factor}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          {/* Action Plan */}
          {synthesis.actionPlan && synthesis.actionPlan.length > 0 && (
            <div className="mt-6">
              <h4 className="font-mono text-sm font-medium text-foreground flex items-center gap-2 mb-3">
                <CheckCircle2 className="h-4 w-4 text-primary" /> Recommended Action Plan
              </h4>
              <div className="space-y-2">
                {synthesis.actionPlan.map((step: string, i: number) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-lg border border-border/40 bg-card">
                    <div className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-mono border border-primary/20">
                      {i + 1}
                    </div>
                    <p className="text-sm text-foreground/90 mt-0.5">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Follow-up Questions */}
          {synthesis.followUpQuestions && synthesis.followUpQuestions.length > 0 && (
            <div className="mt-8 pt-6 border-t border-border/40">
              <h4 className="font-mono text-xs text-muted-foreground uppercase flex items-center gap-2 mb-4">
                <MessageSquarePlus className="h-4 w-4" /> Recommended Follow-ups
              </h4>
              <div className="flex flex-wrap gap-2">
                {synthesis.followUpQuestions.map((q: string, i: number) => (
                  <button
                    key={i}
                    onClick={() => onFollowUpClick(q)}
                    className="text-left text-sm px-3 py-2 rounded-lg bg-secondary/50 hover:bg-primary/10 hover:text-primary hover:border-primary/30 border border-transparent transition-colors text-foreground/80"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
          
        </CardContent>
      </Card>
    </motion.div>
  );
}
