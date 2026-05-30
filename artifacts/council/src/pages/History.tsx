import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { ModeBadge } from "@/components/council/ModeBadge";
import { 
  useListCouncilSessions, 
  useDeleteCouncilSession,
  getListCouncilSessionsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { History as HistoryIcon, Trash2, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";

export default function History() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: sessions, isLoading } = useListCouncilSessions();
  const deleteSession = useDeleteCouncilSession();

  const handleDelete = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    deleteSession.mutate(
      { id },
      {
        onSuccess: () => {
          toast.success("Session deleted");
          queryClient.invalidateQueries({ queryKey: getListCouncilSessionsQueryKey() });
        },
        onError: () => {
          toast.error("Failed to delete session");
        }
      }
    );
  };

  return (
    <Shell>
      <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
              <HistoryIcon className="h-8 w-8 text-primary" />
              Session History
            </h1>
            <p className="text-muted-foreground mt-2">
              Review past intelligence councils and their synthesized outcomes.
            </p>
          </div>
        </div>

        <div className="border border-border/50 rounded-xl bg-card overflow-hidden shadow-sm">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin mb-4 text-primary" />
              <p>Loading sessions...</p>
            </div>
          ) : !sessions || sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <HistoryIcon className="h-12 w-12 opacity-20 mb-4" />
              <p className="text-lg font-medium text-foreground">No history yet</p>
              <p className="text-sm mt-1 mb-6">Your past council sessions will appear here.</p>
              <Button onClick={() => setLocation("/")}>Start a New Query</Button>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead className="w-[50%] font-mono uppercase text-xs tracking-wider">Query</TableHead>
                  <TableHead className="font-mono uppercase text-xs tracking-wider">Mode</TableHead>
                  <TableHead className="font-mono uppercase text-xs tracking-wider">Status</TableHead>
                  <TableHead className="font-mono uppercase text-xs tracking-wider">Date</TableHead>
                  <TableHead className="text-right font-mono uppercase text-xs tracking-wider">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((session) => (
                  <TableRow 
                    key={session.id} 
                    className="group border-border/50 hover:bg-muted/20 cursor-pointer"
                    onClick={() => setLocation(`/session/${session.id}`)}
                  >
                    <TableCell className="font-medium text-foreground/90 max-w-[300px] truncate">
                      <span className="truncate block" title={session.query}>{session.query}</span>
                    </TableCell>
                    <TableCell>
                      <ModeBadge mode={session.mode} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-sm">
                        <div className={`h-2 w-2 rounded-full ${
                          session.status === 'complete' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' :
                          session.status === 'processing' ? 'bg-primary shadow-[0_0_8px_rgba(59,130,246,0.5)] animate-pulse' :
                          session.status === 'error' ? 'bg-red-500' : 'bg-muted-foreground'
                        }`} />
                        <span className="capitalize text-muted-foreground">{session.status}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground font-mono text-xs">
                      {format(new Date(session.createdAt), "MMM d, yyyy HH:mm")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-muted-foreground hover:text-red-400 hover:bg-red-400/10"
                          onClick={(e) => handleDelete(e, session.id)}
                          disabled={deleteSession.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10"
                        >
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </Shell>
  );
}
