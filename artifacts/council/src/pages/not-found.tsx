import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { Button } from "@/components/ui/button";
import { Hexagon } from "lucide-react";

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <Shell>
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-6">
        <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-muted border border-border">
          <Hexagon className="h-8 w-8 text-muted-foreground" />
        </div>
        <div>
          <h1 className="text-5xl font-bold text-foreground mb-2 font-mono">404</h1>
          <h2 className="text-xl font-semibold text-foreground mb-2">Page not found</h2>
          <p className="text-muted-foreground text-sm max-w-sm">
            The page you're looking for doesn't exist or has been moved.
          </p>
        </div>
        <Button onClick={() => setLocation("/")}>Go to Dashboard</Button>
      </div>
    </Shell>
  );
}
