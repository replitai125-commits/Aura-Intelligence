import { useState } from "react";
import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { useCredits } from "@/hooks/use-credits";
import { useAuth } from "@/hooks/use-auth";
import { useStripeProducts, useStripeCheckout, useStripeSubscription } from "@/hooks/use-stripe";
import { Check, Zap, CreditCard, Crown, Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";

const FREE_FEATURES = [
  "5 councils lifetime",
  "Decision Memory (limited to 5)",
  "All 3 frontier AI models",
  "Swift + Full Council",
];

const PRO_FEATURES = [
  "100 councils / month",
  "Unlimited Decision Memory",
  "PDF export of every session",
  "Advanced query templates",
  "Priority processing",
  "All query modes",
  "Follow-up conversations",
];

export default function Pricing() {
  const [, setLocation] = useLocation();
  const { credits, plan: creditsPlan } = useCredits();
  const { user } = useAuth();
  const { products, loading: productsLoading } = useStripeProducts();
  const { startCheckout, loading: checkoutLoading } = useStripeCheckout();
  const { plan: stripePlan } = useStripeSubscription();
  const [billingInterval, setBillingInterval] = useState<"month" | "year">("month");

  const isPro = stripePlan === "pro" || creditsPlan === "pro";

  // Find the Council Pro product and its prices
  const proProduct = products.find((p) =>
    p.name.toLowerCase().includes("pro") || p.metadata?.plan === "pro",
  );

  const monthlyPrice = proProduct?.prices.find(
    (p) => p.recurring?.interval === "month",
  );
  const yearlyPrice = proProduct?.prices.find(
    (p) => p.recurring?.interval === "year",
  );

  const activePrice = billingInterval === "month" ? monthlyPrice : yearlyPrice;

  const formatPrice = (price: typeof monthlyPrice) => {
    if (!price) return null;
    const dollars = price.unit_amount / 100;
    if (billingInterval === "year") {
      return { monthly: `$${(dollars / 12).toFixed(0)}`, total: `$${dollars}/year` };
    }
    return { monthly: `$${dollars}`, total: null };
  };

  const proFormatted = formatPrice(activePrice);
  const yearSavings = monthlyPrice && yearlyPrice
    ? Math.round(100 - (yearlyPrice.unit_amount / 100) / ((monthlyPrice.unit_amount / 100) * 12) * 100)
    : 17;

  const handleProCTA = async () => {
    if (!user) {
      toast.info("Create a free account to get started.");
      setLocation("/login");
      return;
    }
    if (!activePrice) {
      toast.info("Plans loading — please try again in a moment.");
      return;
    }
    track.upgradeClicked({ source: "pricing_page", currentPlan: isPro ? "pro" : "free" });
    track.checkoutStarted({ priceId: activePrice.id, interval: billingInterval });
    try {
      await startCheckout(activePrice.id);
    } catch (err: any) {
      toast.error(err.message ?? "Failed to start checkout. Please try again.");
    }
  };

  return (
    <Shell>
      <div className="max-w-4xl mx-auto space-y-10 pb-16">
        {/* Header */}
        <div className="text-center space-y-3 pt-4">
          <div className="flex items-center justify-center gap-2 text-primary mb-2">
            <CreditCard className="h-5 w-5" />
            <span className="text-sm font-semibold uppercase tracking-wide">Plans & Billing</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Simple, transparent pricing</h1>
          <p className="text-muted-foreground text-sm max-w-md mx-auto">
            Start free. Upgrade when you need more councils.
          </p>

          {/* Current status pill */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-border bg-card text-sm text-muted-foreground">
            <Zap className="h-3.5 w-3.5 text-primary" />
            {isPro ? (
              <>You are on <span className="font-semibold text-foreground">Council Pro</span></>
            ) : (
              <>You are on <span className="font-semibold text-foreground">Free</span>
                {credits !== null && (
                  <> · <span className="font-semibold text-foreground">{credits} credit{credits !== 1 ? "s" : ""}</span> remaining</>
                )}</>
            )}
          </div>
        </div>

        {/* Billing toggle */}
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => setBillingInterval("month")}
            className={cn(
              "px-4 py-1.5 rounded-full text-sm font-medium transition-colors border",
              billingInterval === "month"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border hover:text-foreground",
            )}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingInterval("year")}
            className={cn(
              "px-4 py-1.5 rounded-full text-sm font-medium transition-colors border relative",
              billingInterval === "year"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border hover:text-foreground",
            )}
          >
            Annual
            <span className="absolute -top-2 -right-2 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-success text-white">
              -{yearSavings}%
            </span>
          </button>
        </div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {/* Free */}
          <div className="relative flex flex-col rounded-xl border border-border bg-card p-6 space-y-5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-base font-bold text-foreground">Free</h2>
                {!isPro && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/15 text-success border border-success/20 font-medium">
                    Current
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold text-foreground">$0</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Forever free</p>
            </div>

            <ul className="space-y-2 flex-1">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2 text-xs text-muted-foreground">
                  <Check className="h-3.5 w-3.5 mt-0.5 shrink-0 text-success" />
                  {f}
                </li>
              ))}
            </ul>

            <Button
              variant="outline"
              className="w-full h-9 text-sm"
              onClick={() => setLocation("/")}
            >
              {!isPro ? "Your current plan" : "Downgrade"}
            </Button>
          </div>

          {/* Pro */}
          <div className="relative flex flex-col rounded-xl border-2 border-primary bg-primary/5 shadow-lg shadow-primary/10 p-6 space-y-5">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-primary text-primary-foreground shadow-sm flex items-center gap-1">
                <Crown className="h-3 w-3" />
                Most Popular
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-base font-bold text-primary">Council Pro</h2>
                {isPro && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/20 font-medium">
                    Current
                  </span>
                )}
              </div>
              {productsLoading ? (
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading pricing…
                </div>
              ) : proFormatted ? (
                <>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-foreground">{proFormatted.monthly}</span>
                    <span className="text-xs text-muted-foreground">/month</span>
                  </div>
                  {proFormatted.total && (
                    <p className="text-xs text-muted-foreground mt-1">billed {proFormatted.total}</p>
                  )}
                </>
              ) : (
                <div className="text-2xl font-bold text-foreground">
                  {billingInterval === "month" ? "$19/mo" : "$159/yr"}
                </div>
              )}
            </div>

            <ul className="space-y-2 flex-1">
              {PRO_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2 text-xs text-foreground">
                  <Check className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
                  {f}
                </li>
              ))}
            </ul>

            {isPro ? (
              <Button variant="outline" className="w-full h-9 text-sm" disabled>
                <Crown className="h-3.5 w-3.5 mr-1.5" />
                Active subscription
              </Button>
            ) : (
              <Button
                className="w-full h-9 text-sm font-medium gap-1.5"
                onClick={handleProCTA}
                disabled={checkoutLoading}
              >
                {checkoutLoading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Redirecting…</>
                ) : (
                  <>Upgrade to Pro <ExternalLink className="h-3.5 w-3.5" /></>
                )}
              </Button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="text-center space-y-2">
          <p className="text-xs text-muted-foreground">
            Secure payment via Stripe · Cancel anytime · Instant access
          </p>
          {isPro && (
            <p className="text-xs text-muted-foreground">
              Manage your subscription in{" "}
              <button
                className="underline text-foreground hover:text-primary transition-colors"
                onClick={() => setLocation("/settings")}
              >
                Account & Billing
              </button>
            </p>
          )}
        </div>
      </div>
    </Shell>
  );
}
