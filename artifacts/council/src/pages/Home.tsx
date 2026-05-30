import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { QueryInput } from "@/components/council/QueryInput";
import { ModeBadge } from "@/components/council/ModeBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetCouncilStats, useCreateCouncilSession, useListCouncilSessions } from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";
import { motion } from "framer-motion";
import { Hexagon, Activity, LayoutGrid, Clock } from "lucide-react";

export default function Home() {
  const [, setLocation] = useLocation();
  const { data: stats, isLoading: statsLoading } = useGetCouncilStats();
  const { data: sessions, isLoading: sessionsLoading } = useListCouncilSessions();
  const createSession = useCreateCouncilSession();

  const handleQuerySubmit = (query: string) => {
    createSession.mutate(
      { data: { query } },
      {
        onSuccess: (newSession) => {
          setLocation(`/session/${newSession.id}`);
        },
      }
    );
  };

  const recentSessions = sessions?.slice(0, 5) || [];

  return (
    <Shell>
      <div className="flex flex-col items-center justify-center min-h-[70vh] py-12 space-y-16">
        {/* Hero Section */}
        <div className="text-center space-y-6 w-full max-w-4xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center justify-center p-3 rounded-2xl bg-primary/10 border border-primary/20 mb-4 shadow-[0_0_30px_rgba(59,130,246,0.15)]"
          >
            <Hexagon className="h-10 w-10 text-primary" />
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-4xl md:text-6xl font-bold tracking-tight text-foreground"
          >
            Intelligence <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">Synthesized.</span>
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto"
          >
            Deploy three expert AI models simultaneously. Evaluate trade-offs, uncover blind spots, and reach high-stakes decisions faster.
          </motion.p>
        </div>

        {/* Input Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="w-full max-w-3xl"
        >
          <QueryInput onSubmit={handleQuerySubmit} isLoading={createSession.isPending} />
        </motion.div>

        {/* Info Grid */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {/* Stats Card */}
          <Card className="bg-card/50 backdrop-blur border-border/50 col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-mono flex items-center gap-2 text-muted-foreground uppercase tracking-wider">
                <Activity className="h-4 w-4 text-primary" /> System Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <div className="animate-pulse space-y-2">
                  <div className="h-8 bg-muted rounded w-1/2" />
                  <div className="h-4 bg-muted rounded w-3/4" />
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="text-3xl font-bold text-foreground">
                      {stats?.totalSessions || 0}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono mt-1">Total Evaluations</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/40">
                    <div className="text-center p-2 rounded bg-muted/30 border border-border/50">
                      <div className="text-lg font-semibold text-emerald-400">
                        {stats?.completedSessions || 0}
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono uppercase">Completed</div>
                    </div>
                    <div className="text-center p-2 rounded bg-muted/30 border border-border/50">
                      <div className="text-lg font-semibold text-primary">
                        {(stats?.totalSessions || 0) - (stats?.completedSessions || 0)}
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono uppercase">Processing</div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Sessions Card */}
          <Card className="bg-card/50 backdrop-blur border-border/50 col-span-1 md:col-span-2">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-mono flex items-center gap-2 text-muted-foreground uppercase tracking-wider">
                <Clock className="h-4 w-4 text-accent" /> Recent Councils
              </CardTitle>
              {recentSessions.length > 0 && (
                <button 
                  onClick={() => setLocation('/history')}
                  className="text-xs text-primary hover:underline font-mono"
                >
                  View All
                </button>
              )}
            </CardHeader>
            <CardContent>
              {sessionsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="h-12 bg-muted/50 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : recentSessions.length > 0 ? (
                <div className="space-y-2">
                  {recentSessions.map((session) => (
                    <div 
                      key={session.id}
                      onClick={() => setLocation(`/session/${session.id}`)}
                      className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-border/40 bg-background/50 hover:bg-muted/30 hover:border-primary/30 cursor-pointer transition-all"
                    >
                      <div className="flex-1 truncate">
                        <div className="text-sm font-medium text-foreground/90 truncate group-hover:text-primary transition-colors">
                          {session.query}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                          <span className="font-mono">{formatDistanceToNow(new Date(session.createdAt), { addSuffix: true })}</span>
                          <span>•</span>
                          <span className={
                            session.status === 'complete' ? 'text-emerald-400' :
                            session.status === 'processing' ? 'text-blue-400' :
                            session.status === 'error' ? 'text-red-400' : 'text-muted-foreground'
                          }>
                            {session.status}
                          </span>
                        </div>
                      </div>
                      <ModeBadge mode={session.mode} className="shrink-0" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-32 text-center text-muted-foreground">
                  <LayoutGrid className="h-8 w-8 mb-2 opacity-20" />
                  <p className="text-sm">No recent sessions.</p>
                  <p className="text-xs">Start a query above to begin.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </Shell>
  );
}
