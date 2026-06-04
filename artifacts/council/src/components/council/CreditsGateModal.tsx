import { Link } from "wouter";
import { Zap, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCredits } from "@/hooks/use-credits";

export function CreditsGateModal() {
  const { gateModalOpen, hideGateModal } = useCredits();
  if (!gateModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-background/80 backdrop-blur-sm"
        onClick={hideGateModal}
      />

      {/* Modal */}
      <div className="relative w-full max-w-sm bg-card border border-border rounded-xl shadow-2xl p-6 space-y-5">
        {/* Close */}
        <button
          onClick={hideGateModal}
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-warning/10 border border-warning/20 mx-auto">
          <Zap className="h-6 w-6 text-warning" />
        </div>

        {/* Copy */}
        <div className="text-center space-y-1.5">
          <h2 className="text-base font-semibold text-foreground">You've used all your credits</h2>
          <p className="text-sm text-muted-foreground">
            Upgrade to keep running Council analyses and follow-up questions.
          </p>
        </div>

        {/* Actions */}
        <div className="space-y-2.5">
          <Link href="/pricing" onClick={hideGateModal}>
            <Button className="w-full h-10 font-medium">
              View pricing
            </Button>
          </Link>
          <Button
            variant="outline"
            className="w-full h-10 border-border/60"
            onClick={hideGateModal}
          >
            Maybe later
          </Button>
        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-muted-foreground">
          Full Council analysis costs 5 credits · Follow-ups cost 1 credit
        </p>
      </div>
    </div>
  );
}
