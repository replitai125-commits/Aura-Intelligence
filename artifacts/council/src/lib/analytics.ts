import posthog from "posthog-js";

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST as string | undefined ?? "https://us.i.posthog.com";

let initialized = false;

export function initAnalytics(userId?: string, email?: string) {
  if (!POSTHOG_KEY) return;
  if (!initialized) {
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: false,
      persistence: "localStorage",
    });
    initialized = true;
  }
  if (userId) {
    posthog.identify(userId, { email });
  }
}

export function resetAnalytics() {
  if (!POSTHOG_KEY || !initialized) return;
  posthog.reset();
}

export function trackEvent(event: string, props?: Record<string, unknown>) {
  if (!POSTHOG_KEY || !initialized) return;
  posthog.capture(event, props);
}

export const track = {
  signupCompleted: (props?: { method?: string }) =>
    trackEvent("signup_completed", props),

  loginCompleted: (props?: { method?: string }) =>
    trackEvent("login_completed", props),

  councilStarted: (props?: { mode?: string; queryLength?: number }) =>
    trackEvent("council_started", props),

  councilCompleted: (props?: { mode?: string; sessionId?: string | number; durationMs?: number }) =>
    trackEvent("council_completed", props),

  decisionSaved: (props?: { sessionId?: string | number }) =>
    trackEvent("decision_saved", props),

  reportExported: (props?: { sessionId?: string | number; format?: string }) =>
    trackEvent("report_exported", props),

  upgradeClicked: (props?: { source?: string; currentPlan?: string }) =>
    trackEvent("upgrade_clicked", props),

  checkoutStarted: (props?: { priceId?: string; interval?: string }) =>
    trackEvent("checkout_started", props),

  subscriptionCreated: (props?: { plan?: string; interval?: string }) =>
    trackEvent("subscription_created", props),

  subscriptionCancelled: (props?: { plan?: string }) =>
    trackEvent("subscription_cancelled", props),

  templateUsed: (props?: { templateName?: string }) =>
    trackEvent("template_used", props),

  followupQuestionUsed: (props?: { sessionId?: string | number }) =>
    trackEvent("followup_question_used", props),
};
