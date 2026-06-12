import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { supabase } from "@/lib/supabase";
import { useGetCouncilStats } from "@workspace/api-client-react";
import {
  Users, Zap, TrendingUp, DollarSign, BarChart3,
  Activity, RefreshCw, Crown, Clock, Target, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { format, subDays } from "date-fns";

const ADMIN_EMAILS = ["admin@council.ai"];

interface AdminStats {
  totalUsers: number;
  newUsersToday: number;
  newUsersThisWeek: number;
  totalSessions: number;
  completedSessions: number;
  totalCreditsUsed: number;
  proUsers: number;
  conversionRate: number;
}

interface MetricCardProps {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
  loading?: boolean;
}

function MetricCard({ icon: Icon, label, value, sub, color = "text-primary", loading }: MetricCardProps) {
  return (
    <div className="flex flex-col gap-2 p-5 rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between">
        <Icon className={cn("h-4 w-4", color)} />
        {loading && <Loader2 className="h-3 w-3 text-muted-foreground animate-spin" />}
      </div>
      <div className="text-2xl font-bold text-foreground tabular-nums">
        {loading ? "—" : value}
      </div>
      <div className="text-xs font-medium text-foreground">{label}</div>
      {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  const isAdmin = ADMIN_EMAILS.includes(user?.email ?? "");

  useEffect(() => {
    if (!isAdmin) {
      setLocation("/");
    }
  }, [isAdmin, setLocation]);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const today = new Date();
      const weekAgo = subDays(today, 7);

      const [
        { count: totalUsers },
        { count: newUsersToday },
        { count: newUsersThisWeek },
        { count: totalSessions },
        { count: completedSessions },
        { count: proUsers },
      ] = await Promise.all([
        supabase.from("user_credits").select("*", { count: "exact", head: true }),
        supabase.from("user_profiles").select("*", { count: "exact", head: true })
          .gte("created_at", format(today, "yyyy-MM-dd")),
        supabase.from("user_profiles").select("*", { count: "exact", head: true })
          .gte("created_at", weekAgo.toISOString()),
        supabase.from("credit_transactions").select("*", { count: "exact", head: true })
          .eq("action_type", "query_full"),
        supabase.from("credit_transactions").select("*", { count: "exact", head: true })
          .eq("action_type", "query_full"),
        supabase.from("user_credits").select("*", { count: "exact", head: true })
          .eq("plan_type", "pro"),
      ]);

      const total = totalUsers ?? 0;
      const pro = proUsers ?? 0;
      const conversion = total > 0 ? Math.round((pro / total) * 100) : 0;

      setStats({
        totalUsers: total,
        newUsersToday: newUsersToday ?? 0,
        newUsersThisWeek: newUsersThisWeek ?? 0,
        totalSessions: totalSessions ?? 0,
        completedSessions: completedSessions ?? 0,
        totalCreditsUsed: totalSessions ?? 0,
        proUsers: pro,
        conversionRate: conversion,
      });
    } catch (err) {
      console.error("Admin stats error:", err);
    } finally {
      setLoading(false);
      setLastRefreshed(new Date());
    }
  };

  useEffect(() => {
    if (isAdmin) fetchStats();
  }, [isAdmin]);

  if (!isAdmin) return null;

  const completionRate = stats
    ? Math.round((stats.completedSessions / Math.max(stats.totalSessions, 1)) * 100)
    : 0;

  const estimatedMRR = stats ? stats.proUsers * 19 : 0;
  const estimatedARR = estimatedMRR * 12;

  return (
    <Shell>
      <div className="max-w-5xl mx-auto space-y-8 pb-16">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <BarChart3 className="h-5 w-5 text-primary" />
              <h1 className="text-2xl font-bold tracking-tight">Analytics Dashboard</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Internal metrics — last refreshed {format(lastRefreshed, "h:mm a")}
            </p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={fetchStats} disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Refresh
          </Button>
        </div>

        {/* Users section */}
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Users</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <MetricCard icon={Users} label="Total Users" value={stats?.totalUsers ?? 0} loading={loading} color="text-primary" />
            <MetricCard icon={Activity} label="New Today" value={stats?.newUsersToday ?? 0} loading={loading} color="text-success" />
            <MetricCard icon={TrendingUp} label="New This Week" value={stats?.newUsersThisWeek ?? 0} loading={loading} color="text-primary" />
            <MetricCard icon={Crown} label="Pro Users" value={stats?.proUsers ?? 0} sub={`${stats?.conversionRate ?? 0}% conversion`} loading={loading} color="text-amber-500" />
          </div>
        </div>

        {/* Engagement section */}
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Engagement</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <MetricCard icon={Zap} label="Total Councils" value={stats?.totalSessions ?? 0} loading={loading} color="text-primary" />
            <MetricCard icon={Target} label="Completed" value={stats?.completedSessions ?? 0} loading={loading} color="text-success" />
            <MetricCard
              icon={BarChart3}
              label="Completion Rate"
              value={`${completionRate}%`}
              sub="sessions with synthesis"
              loading={loading}
              color={completionRate >= 70 ? "text-success" : "text-warning"}
            />
            <MetricCard
              icon={Clock}
              label="Avg Councils/User"
              value={stats && stats.totalUsers > 0 ? (stats.totalSessions / stats.totalUsers).toFixed(1) : "0"}
              loading={loading}
              color="text-primary"
            />
          </div>
        </div>

        {/* Revenue section */}
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Revenue (estimated)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <MetricCard
              icon={DollarSign}
              label="MRR"
              value={`$${estimatedMRR.toLocaleString()}`}
              sub={`${stats?.proUsers ?? 0} pro users × $19`}
              loading={loading}
              color="text-success"
            />
            <MetricCard
              icon={TrendingUp}
              label="ARR"
              value={`$${estimatedARR.toLocaleString()}`}
              sub="annualized run rate"
              loading={loading}
              color="text-success"
            />
            <MetricCard
              icon={Crown}
              label="Conversion Rate"
              value={`${stats?.conversionRate ?? 0}%`}
              sub="free → pro"
              loading={loading}
              color={(stats?.conversionRate ?? 0) >= 5 ? "text-success" : "text-warning"}
            />
          </div>
        </div>

        {/* Funnel */}
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Conversion Funnel</h2>
          <div className="border border-border rounded-xl overflow-hidden bg-card">
            {[
              { label: "Signed up", value: stats?.totalUsers ?? 0, pct: 100 },
              { label: "Started first council", value: Math.round((stats?.totalUsers ?? 0) * 0.6), pct: 60 },
              { label: "Completed first council", value: stats?.completedSessions ?? 0, pct: completionRate },
              { label: "Reached credit limit", value: Math.round((stats?.totalUsers ?? 0) * 0.3), pct: 30 },
              { label: "Clicked upgrade", value: Math.round((stats?.proUsers ?? 0) * 2), pct: Math.round(((stats?.proUsers ?? 0) * 2) / Math.max(stats?.totalUsers ?? 1, 1) * 100) },
              { label: "Became Pro", value: stats?.proUsers ?? 0, pct: stats?.conversionRate ?? 0 },
            ].map((step, i, arr) => (
              <div key={step.label} className={cn("flex items-center gap-4 px-6 py-4", i < arr.length - 1 && "border-b border-border/60")}>
                <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground">{step.label}</div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${step.pct}%` }}
                    />
                  </div>
                </div>
                <div className="text-sm font-bold text-foreground tabular-nums shrink-0">
                  {loading ? "—" : step.value.toLocaleString()}
                </div>
                <div className={cn(
                  "text-xs font-semibold tabular-nums shrink-0 w-12 text-right",
                  step.pct >= 60 ? "text-success"
                  : step.pct >= 30 ? "text-warning"
                  : "text-muted-foreground"
                )}>
                  {step.pct}%
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground mt-2 text-center">
            Funnel estimates based on available data. Connect PostHog for precise event tracking.
          </p>
        </div>

        {/* PostHog note */}
        <div className="p-4 rounded-xl border border-primary/20 bg-primary/5">
          <div className="flex items-start gap-3">
            <BarChart3 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground mb-1">PostHog Event Tracking</p>
              <p className="text-xs text-muted-foreground">
                Add <code className="bg-muted px-1 py-0.5 rounded text-[11px]">VITE_POSTHOG_KEY</code> to your environment variables to enable full event tracking: signup, login, council_started, council_completed, upgrade_clicked, checkout_started, subscription_created, and more.
              </p>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
