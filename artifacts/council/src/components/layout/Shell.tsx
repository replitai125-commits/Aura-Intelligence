import { Link, useLocation } from "wouter";
import { ReactNode } from "react";
import { Hexagon, History, LayoutDashboard } from "lucide-react";

export function Shell({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans dark">
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-14 items-center px-4">
          <Link href="/" className="flex items-center gap-2 mr-6 text-foreground hover:text-primary transition-colors">
            <Hexagon className="h-6 w-6 text-primary" />
            <span className="font-semibold tracking-tight">AI Council</span>
          </Link>
          
          <nav className="flex items-center gap-6 text-sm font-medium">
            <Link 
              href="/" 
              className={`flex items-center gap-2 transition-colors hover:text-primary ${location === "/" ? "text-primary" : "text-muted-foreground"}`}
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Dashboard</span>
            </Link>
            <Link 
              href="/history" 
              className={`flex items-center gap-2 transition-colors hover:text-primary ${location === "/history" ? "text-primary" : "text-muted-foreground"}`}
            >
              <History className="h-4 w-4" />
              <span>History</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  );
}
