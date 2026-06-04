import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { useCredits } from "@/hooks/use-credits";
import { Check, Zap, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: null,
    credits: 5,
    queries: "1 full Council query",
    highlight: false,
    badge: null,
    features: [
      "5 credits on signup",
      "1 full Council query",
      "Swift Council only",
      "No follow-ups",
    ],
  },
  {
    id: "starter",
    name: "Starter",
    price: "₹399",
    credits: 50,
    queries: "10 full Council queries",
    highlight: false,
    badge: null,
    features: [
      "50 credits",
      "10 full Council queries",
      "Follow-up conversations (1 credit each)",
      "Full Council + Swift Council",
      "Session history",
      "Credits never expire",
    ],
  },
  {
    id: "popular",
    name: "Popular",
    price: "₹799",
    credits: 120,
    queries: "24 full Council queries",
    highlight: true,
    badge: "Most Popular",
    features: [
      "120 credits",
      "24 full Council queries",
      "Everything in Starter",
      "Elite Council access",
      "Priority processing",
      "All query modes",
    ],
  },
  {
    id: "power",
    name: "Power",
    price: "₹1,999",
    credits: 350,
    queries: "70 full Council queries",
    highlight: false,
    badge: null,
    features: [
      "350 credits",
      "70 full Council queries",
      "Everything in Popular",
      "Decision Journal",
      "Export sessions",
      "Early access to new features",
    ],
  },
];

export default function Pricing() {
  const [, setLocation] = useLocation();
  const { credits, plan } = useCredits();

  const currentPlanLabel =
    plan === "free" ? "Free"
    : plan === "starter" ? "Starter"
    : plan === "popular" ? "Popular"
    : plan === "power" ? "Power"
    : "Free";

  return (
    <Shell>
      <div className="max-w-5xl mx-auto space-y-10 pb-16">
        {/* Header */}
        <div className="text-center space-y-3 pt-4">
          <div className="flex items-center justify-center gap-2 text-primary mb-2">
            <CreditCard className="h-5 w-5" />
            <span className="text-sm font-semibold uppercase tracking-wide">Plans</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Credit Packs</h1>
          <p className="text-muted-foreground text-sm max-w-md mx-auto">
            Buy credits once, use them anytime. No subscriptions, no expiry on paid plans.
          </p>

          {/* Current plan pill */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-border bg-card text-sm text-muted-foreground">
            <Zap className="h-3.5 w-3.5 text-primary" />
            You are on the <span className="font-semibold text-foreground">{currentPlanLabel}</span> plan
            {credits !== null && (
              <> · <span className="font-semibold text-foreground">{credits} credit{credits !== 1 ? "s" : ""}</span> remaining</>
            )}
          </div>
        </div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PLANS.map((p) => {
            const isCurrent = plan === p.id;
            return (
              <div
                key={p.id}
                className={cn(
                  "relative flex flex-col rounded-xl border p-5 space-y-5 transition-all",
                  p.highlight
                    ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                    : "border-border bg-card"
                )}
              >
                {/* Badge */}
                {p.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-primary text-primary-foreground shadow-sm">
                      {p.badge}
                    </span>
                  </div>
                )}

                {/* Plan name + price */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h2 className={cn("text-base font-bold", p.highlight ? "text-primary" : "text-foreground")}>
                      {p.name}
                    </h2>
                    {isCurrent && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/15 text-success border border-success/20 font-medium">
                        Current
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1">
                    {p.price ? (
                      <>
                        <span className="text-2xl font-bold text-foreground">{p.price}</span>
                        <span className="text-xs text-muted-foreground">one-time</span>
                      </>
                    ) : (
                      <span className="text-2xl font-bold text-foreground">Free</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{p.credits} credits · {p.queries}</p>
                </div>

                {/* Features */}
                <ul className="space-y-2 flex-1">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <Check className={cn("h-3.5 w-3.5 mt-0.5 shrink-0", p.highlight ? "text-primary" : "text-success")} />
                      {f}
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                {p.price ? (
                  <Button
                    className={cn("w-full h-9 text-sm font-medium", !p.highlight && "variant-outline")}
                    variant={p.highlight ? "default" : "outline"}
                    onClick={() => toast.info("Payment coming soon — we'll notify you when ready.")}
                  >
                    Buy Now
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    className="w-full h-9 text-sm text-muted-foreground cursor-default"
                    onClick={() => setLocation("/")}
                  >
                    {isCurrent ? "Your current plan" : "Get started free"}
                  </Button>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-muted-foreground">
          Each full Council analysis costs 5 credits · Follow-up questions cost 1 credit · Paid credits never expire
        </p>
      </div>
    </Shell>
  );
}
