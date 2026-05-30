import { useParams, useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { ModeBadge } from "@/components/council/ModeBadge";
import { ModelCard } from "@/components/council/ModelCard";
import { SynthesisPanel } from "@/components/council/SynthesisPanel";
import { useCouncilStream } from "@/hooks/use-council-stream";
import { useGetCouncilSession, useCreateCouncilSession, getGetCouncilSessionQueryKey } from "@workspace/api-client-react";
import { Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

export default function Session() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const sessionId = params.id ? parseInt(params.id, 10) : null;

  const { data: session, isLoading, error: sessionError } = useGetCouncilSession(sessionId!, {
    query: {
      enabled: !!sessionId,
      queryKey: getGetCouncilSessionQueryKey(sessionId!)
    }
  });

  const createSession = useCreateCouncilSession();

  // If the session exists but synthesis is not yet complete, connect to SSE stream
  const needsStream = session && session.status !== "complete" && session.status !== "error";
  const streamState = useCouncilStream(needsStream ? sessionId : null, session?.query);

  const handleFollowUp = (query: string) => {
    createSession.mutate(
      { data: { query } },
      {
        onSuccess: (newSession) => {
          setLocation(`/session/${newSession.id}`);
        }
      }
    );
  };

  if (isLoading) {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-muted-foreground">
          <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
          <p className="font-mono text-sm tracking-widest uppercase">Connecting to Intelligence Council...</p>
        </div>
      </Shell>
    );
  }

  if (sessionError || !session) {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <AlertCircle className="h-12 w-12 text-red-500 mb-4" />
          <h2 className="text-xl font-bold mb-2">Session Not Found</h2>
          <p className="text-muted-foreground mb-6">This council session may have been deleted or does not exist.</p>
          <Button onClick={() => setLocation("/")}>Return Home</Button>
        </div>
      </Shell>
    );
  }

  // Determine what to show for models: if completed use API data, else use stream state
  const getModelData = (index: number) => {
    if (session.status === "complete" && session.modelResponses && session.modelResponses.length > index) {
      const resp = session.modelResponses[index];
      return {
        label: resp.modelLabel,
        content: resp.response,
        assumptions: resp.assumptions,
        confidence: resp.confidence,
        status: "complete" as const
      };
    }
    return streamState.models[index];
  };

  // Determine synthesis data
  const synthesis = session.synthesis || streamState.synthesis;
  
  // Streaming synthesis text before fully structured data is available
  const isSynthesizing = streamState.synthesisStatus === "streaming" && !synthesis;

  return (
    <Shell>
      <div className="max-w-[1400px] mx-auto space-y-8 pb-12">
        {/* Header Section */}
        <div className="bg-card/50 border border-border/50 rounded-2xl p-6 md:p-8 backdrop-blur shadow-sm">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground leading-snug max-w-4xl">
              {session.query}
            </h1>
            <div className="shrink-0 flex flex-col items-end gap-2">
              <ModeBadge mode={session.mode} className="text-sm px-3 py-1" />
              {session.status === "processing" && (
                <div className="flex items-center gap-2 text-xs font-mono text-primary bg-primary/10 px-2 py-1 rounded border border-primary/20">
                  <RefreshCw className="h-3 w-3 animate-spin" /> Live Session
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Models Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => {
            const data = getModelData(i);
            return (
              <ModelCard 
                key={i} 
                index={i}
                label={data.label}
                content={data.content}
                assumptions={data.assumptions}
                confidence={data.confidence}
                status={data.status}
              />
            );
          })}
        </div>

        {/* Synthesis Section */}
        <AnimatePresence mode="popLayout">
          {isSynthesizing && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="w-full"
            >
              <div className="w-full p-6 rounded-2xl border border-primary/30 bg-primary/5 animate-pulse">
                <h3 className="text-primary font-mono text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin" /> Synthesizing findings...
                </h3>
                <div className="text-sm text-foreground/80 whitespace-pre-wrap font-sans leading-relaxed">
                  {streamState.synthesisText}
                  <span className="inline-block w-2 h-4 ml-1 bg-primary align-middle" />
                </div>
              </div>
            </motion.div>
          )}

          {synthesis && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <SynthesisPanel 
                synthesis={synthesis} 
                onFollowUpClick={handleFollowUp}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Shell>
  );
}
