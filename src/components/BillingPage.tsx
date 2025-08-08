import React, { useEffect, useState } from "react";
import { useSubscription } from "../context/SubscriptionContext";
import {
  SUBSCRIPTION_PLANS,
  createCheckoutSession,
  redirectToCustomerPortal,
} from "../services/stripeService";
import {
  createStripeCheckout,
  handleCheckoutSuccess,
  handleCheckoutCancel,
  STRIPE_PRICE_IDS,
} from "../services/stripeCheckout";
import {
  CalendarDaysIcon,
  CheckCircleIcon,
  XCircleIcon,
  ChartBarIcon,
  StarIcon,
  BoltIcon,
  ShieldCheckIcon,
  DocumentTextIcon,
  ClockIcon,
} from "./IconComponents";
import { CreditCardIcon } from "./ProfessionalIcons";
import { auth } from "../config/firebase";
import LoadingSpinner from "./LoadingSpinner";

const BillingPage: React.FC = () => {
  const { billingInfo, loading, refreshBilling } = useSubscription();
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">(
    "monthly",
  );

  // Helper function to change billing interval without scroll jumping
  const handleBillingIntervalChange = (interval: "monthly" | "yearly") => {
    // Store current scroll position
    const scrollPosition = window.scrollY;

    // Update state
    setBillingInterval(interval);

    // Restore scroll position after state update
    requestAnimationFrame(() => {
      window.scrollTo(0, scrollPosition);
    });
  };
  const user = auth.currentUser;

  useEffect(() => {
    // Check for success/cancel params from Stripe redirect
    const urlParams = new URLSearchParams(window.location.search);
    const success = urlParams.get("success");
    const canceled = urlParams.get("canceled");
    const sessionId = urlParams.get("session_id");

    if (success) {
      handleCheckoutSuccess(sessionId || undefined);
      refreshBilling();

      // Clean up URL params
      const newUrl = window.location.pathname;
      window.history.replaceState({}, "", newUrl);
    }

    if (canceled) {
      handleCheckoutCancel();

      // Clean up URL params
      const newUrl = window.location.pathname;
      window.history.replaceState({}, "", newUrl);
    }
  }, [refreshBilling]);

  const handleUpgrade = async (planId: string) => {
    if (!user) return;

    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
    if (!plan || !plan.stripePriceId) return;

    setIsProcessing(true);
    setSelectedPlan(planId);

    // Show loading overlay
    const loadingOverlay = document.createElement("div");
    loadingOverlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.8);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
      font-family: system-ui, sans-serif;
    `;
    loadingOverlay.innerHTML = `
      <div style="
        background: white;
        padding: 40px;
        border-radius: 16px;
        text-align: center;
        box-shadow: 0 20px 40px rgba(0,0,0,0.3);
      ">
        <div style="display: flex; justify-content: center; margin-bottom: 20px;">
          <svg width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
            <line x1="1" y1="10" x2="23" y2="10" />
          </svg>
        </div>
        <h3 style="margin: 0 0 12px 0; color: #333;">Starting Checkout</h3>
        <p style="margin: 0; color: #666; margin-bottom: 20px;">Redirecting to secure payment...</p>
        <div style="
          width: 40px;
          height: 4px;
          background: #3b82f6;
          border-radius: 2px;
          margin: 0 auto;
          animation: pulse 1.5s infinite;
        "></div>
        <style>
          @keyframes pulse {
            0%, 100% { opacity: 0.5; }
            50% { opacity: 1; }
          }
        </style>
      </div>
    `;
    document.body.appendChild(loadingOverlay);

    try {
      // Use new Stripe checkout service
      await createStripeCheckout({
        priceId: plan.stripePriceId,
        userId: user.uid,
        userEmail: user.email || "",
        metadata: {
          planId: planId,
          source: "billing_page",
        },
      });

      // Remove loading overlay on success
      if (loadingOverlay.parentNode) {
        loadingOverlay.parentNode.removeChild(loadingOverlay);
      }
    } catch (error: any) {
      console.error("Error upgrading:", error);

      // Remove loading overlay on error
      const loadingOverlay = document.querySelector(
        '[style*="Starting Checkout"]',
      );
      if (loadingOverlay && loadingOverlay.parentNode) {
        loadingOverlay.parentNode.removeChild(loadingOverlay);
      }

      // Handle Firebase Functions not deployed error gracefully
      if (
        error?.message?.includes("INTERNAL") ||
        error?.code === "internal" ||
        error?.toString?.().includes("INTERNAL")
      ) {
        // Show a helpful message for setup in progress
        const notification = document.createElement("div");
        notification.style.cssText = `
          position: fixed;
          top: 20px;
          right: 20px;
          background: linear-gradient(135deg, #3b82f6, #1d4ed8);
          color: white;
          padding: 16px 20px;
          border-radius: 12px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.3);
          z-index: 10000;
          font-family: system-ui, sans-serif;
          font-size: 14px;
          max-width: 350px;
          border: 1px solid rgba(255,255,255,0.2);
        `;
        notification.innerHTML = `
          <div style="display: flex; align-items: center; margin-bottom: 8px;">
            <span style="font-size: 20px; margin-right: 8px;">🚀</span>
            <strong>Setup in Progress</strong>
          </div>
          <p style="margin: 0; line-height: 1.4; opacity: 0.9;">
            Payment system is being configured. Demo checkout will be used for now.
            <br><br>
            <small>Real payments will be enabled once deployment completes.</small>
          </p>
        `;
        document.body.appendChild(notification);

        // Remove notification after 6 seconds
        setTimeout(() => {
          if (document.body.contains(notification)) {
            notification.style.transition = "opacity 0.5s ease";
            notification.style.opacity = "0";
            setTimeout(() => {
              if (document.body.contains(notification)) {
                document.body.removeChild(notification);
              }
            }, 500);
          }
        }, 6000);
      } else {
        // Show generic error for other issues
        alert("Error starting upgrade process. Please try again.");
      }
    } finally {
      setIsProcessing(false);
      setSelectedPlan(null);
    }
  };

  const handleManageBilling = async () => {
    console.log("🔄 Opening Stripe customer portal...");
    window.open(
      "https://billing.stripe.com/p/login/28E9AU9IJbTG9Ecb0Cbo400",
      "_blank",
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-black flex items-center justify-center">
        <div className="text-center">
          <LoadingSpinner />
          <p className="text-slate-400 mt-4">Loading billing information...</p>
        </div>
      </div>
    );
  }

  if (!billingInfo) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-black flex items-center justify-center p-4">
        <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 border border-slate-600/50 rounded-2xl p-8 text-center max-w-md w-full backdrop-blur-xl shadow-2xl">
          <div className="w-16 h-16 bg-gradient-to-br from-sky-500/20 to-purple-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="text-3xl">💳</span>
          </div>
          <h2 className="text-2xl font-semibold text-white mb-3">
            Sign Up Required
          </h2>
          <p className="text-slate-300 mb-6 leading-relaxed">
            To view billing information and manage your subscription, please
            create a free account and claim your 25 free AI credits.
          </p>
          <div className="space-y-3">
            <button
              onClick={() => {
                // Trigger the sign up flow
                window.dispatchEvent(new CustomEvent("showFreeCreditsPopup"));
              }}
              className="w-full px-6 py-3 bg-gradient-to-r from-sky-500 to-purple-500 hover:from-sky-400 hover:to-purple-400 text-white font-semibold rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105"
            >
              �� Claim Free Credits
            </button>
            <p className="text-xs text-slate-400">
              🚀 Instant access • 🔒 No spam • ❌ Cancel anytime
            </p>
          </div>
        </div>
      </div>
    );
  }

  const currentPlan = SUBSCRIPTION_PLANS.find(
    (p) => p.id === (billingInfo.subscription?.planId || "free"),
  )!;
  const usagePercentage =
    currentPlan.limits.generations === -1
      ? 0
      : (billingInfo.usage.generations / currentPlan.limits.generations) * 100;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-black relative overflow-hidden">
      {/* Premium Background Effects */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-500/20 to-purple-600/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gradient-to-tr from-emerald-500/15 to-cyan-500/15 rounded-full blur-3xl animate-pulse delay-1000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-gradient-to-r from-violet-500/10 to-pink-500/10 rounded-full blur-3xl animate-pulse delay-500"></div>
      </div>

      <div className="container mx-auto px-4 py-8 relative z-10">
        <div className="max-w-7xl mx-auto">
          {/* Enhanced Premium Header */}
          <div className="text-center mb-16 relative">
            <div className="inline-flex items-center gap-3 bg-gradient-to-r from-blue-500/10 to-purple-600/10 backdrop-blur-sm border border-blue-500/20 rounded-full px-6 py-3 mb-6">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span className="text-blue-300 text-sm font-medium">
                Premium Dashboard
              </span>
            </div>

            <h1 className="text-6xl font-extrabold mb-6 leading-tight">
              <span className="bg-gradient-to-r from-white via-blue-100 to-purple-200 bg-clip-text text-transparent">
                Billing &
              </span>
              <br />
              <span className="bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                Subscription
              </span>
            </h1>

            <p className="text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed mb-8">
              Take control of your creative journey. Monitor your usage, explore
              powerful features, and{" "}
              <span className="text-blue-400 font-semibold">
                unlock unlimited potential
              </span>{" "}
              with our premium plans.
            </p>

            {/* Trust indicators */}
            <div className="flex items-center justify-center gap-8 text-slate-400 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-400 rounded-full"></div>
                <span>Secure payments</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-400 rounded-full"></div>
                <span>Cancel anytime</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-purple-400 rounded-full"></div>
                <span>Instant activation</span>
              </div>
            </div>
          </div>

          {/* Enhanced Premium Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 xl:gap-8 mb-12">
            {/* Enhanced Current Plan Card */}
            <div className="group relative">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 to-purple-600/20 rounded-2xl blur opacity-75 group-hover:opacity-100 transition-opacity"></div>
              <div className="relative bg-gradient-to-br from-slate-800/90 to-slate-900/90 backdrop-blur-xl border border-blue-500/30 rounded-2xl p-6 hover:border-blue-400/50 transition-all duration-300">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-blue-400 rounded-full animate-pulse"></div>
                    <h3 className="text-sm font-semibold text-blue-300 uppercase tracking-wide">
                      Current Plan
                    </h3>
                  </div>
                  <div className="p-2 bg-blue-500/20 rounded-lg">
                    <StarIcon className="h-5 w-5 text-blue-400" />
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-3xl font-bold text-white">
                    {currentPlan.name}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold text-blue-400">
                      ${currentPlan.price}
                    </span>
                    <span className="text-slate-400">
                      /{currentPlan.interval}
                    </span>
                  </div>
                </div>
                {currentPlan.id === "free" && (
                  <div className="mt-4 px-3 py-1 bg-amber-500/20 border border-amber-500/30 rounded-full">
                    <span className="text-xs text-amber-300 font-medium">
                      Limited Features
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Enhanced Usage Card */}
            <div className="group relative">
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-600/20 to-green-600/20 rounded-2xl blur opacity-75 group-hover:opacity-100 transition-opacity"></div>
              <div className="relative bg-gradient-to-br from-slate-800/90 to-slate-900/90 backdrop-blur-xl border border-emerald-500/30 rounded-2xl p-6 hover:border-emerald-400/50 transition-all duration-300">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-emerald-400 rounded-full animate-pulse"></div>
                    <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wide">
                      Usage This Month
                    </h3>
                  </div>
                  <div className="p-2 bg-emerald-500/20 rounded-lg">
                    <ChartBarIcon className="h-5 w-5 text-emerald-400" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-white">
                      {billingInfo.usage.generations}
                    </span>
                    <span className="text-slate-400">/</span>
                    <span className="text-xl text-emerald-400">
                      {currentPlan.limits.generations === -1
                        ? "∞"
                        : currentPlan.limits.generations}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400">AI generations used</p>
                </div>
                <div className="mt-4 w-full bg-slate-700/50 rounded-full h-2 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-green-400 rounded-full transition-all duration-700"
                    style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Enhanced Status Card */}
            <div className="group relative">
              <div
                className={`absolute inset-0 bg-gradient-to-r ${
                  billingInfo.status === "active"
                    ? "from-green-600/20 to-emerald-600/20"
                    : "from-red-600/20 to-pink-600/20"
                } rounded-2xl blur opacity-75 group-hover:opacity-100 transition-opacity`}
              ></div>
              <div
                className={`relative bg-gradient-to-br from-slate-800/90 to-slate-900/90 backdrop-blur-xl border ${
                  billingInfo.status === "active"
                    ? "border-green-500/30 hover:border-green-400/50"
                    : "border-red-500/30 hover:border-red-400/50"
                } rounded-2xl p-6 transition-all duration-300`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-3 h-3 rounded-full animate-pulse ${
                        billingInfo.status === "active"
                          ? "bg-green-400"
                          : "bg-red-400"
                      }`}
                    ></div>
                    <h3
                      className={`text-sm font-semibold uppercase tracking-wide ${
                        billingInfo.status === "active"
                          ? "text-green-300"
                          : "text-red-300"
                      }`}
                    >
                      Account Status
                    </h3>
                  </div>
                  <div
                    className={`p-2 rounded-lg ${
                      billingInfo.status === "active"
                        ? "bg-green-500/20"
                        : "bg-red-500/20"
                    }`}
                  >
                    {billingInfo.status === "active" ? (
                      <CheckCircleIcon className="h-5 w-5 text-green-400" />
                    ) : (
                      <XCircleIcon className="h-5 w-5 text-red-400" />
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-3xl font-bold text-white capitalize">
                    {billingInfo.status}
                  </p>
                  <p className="text-sm text-slate-400">
                    {billingInfo.status === "active"
                      ? "All features unlocked"
                      : "Limited access"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Enhanced Usage Analytics Section */}
          {/* Enhanced Usage Analytics Section */}
          <div className="relative group mb-12">
            {/* Background glow */}
            <div className="absolute inset-0 bg-gradient-to-r from-violet-600/10 to-cyan-600/10 rounded-3xl blur-xl opacity-75 group-hover:opacity-100 transition-opacity"></div>

            <div className="relative bg-gradient-to-br from-slate-800/80 to-slate-900/80 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-8 hover:border-slate-600/70 transition-all duration-500">
              {/* Header */}
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-gradient-to-br from-yellow-500/20 to-orange-500/20 rounded-2xl border border-yellow-500/30">
                    <BoltIcon className="h-8 w-8 text-yellow-400" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-bold text-white">
                      Usage Analytics
                    </h2>
                    <p className="text-slate-400">
                      Monitor your creative output
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="px-4 py-2 bg-slate-700/50 rounded-xl border border-slate-600/50">
                    <span className="text-sm text-slate-300">Resets in</span>
                    <div className="text-lg font-bold text-white">
                      {new Date(
                        new Date().getFullYear(),
                        new Date().getMonth() + 1,
                        0,
                      ).getDate() - new Date().getDate()}{" "}
                      days
                    </div>
                  </div>
                </div>
              </div>

              {/* Main Usage Display */}
              <div className="space-y-8">
                {/* AI Generations Card */}
                <div className="bg-gradient-to-r from-slate-800/50 to-slate-900/50 rounded-2xl p-6 border border-slate-700/30">
                  <div className="flex justify-between items-center mb-6">
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 rounded-full bg-gradient-to-r from-blue-500 to-cyan-500 animate-pulse"></div>
                      <span className="text-white font-semibold text-lg">
                        AI Content Generations
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-bold text-white mb-1">
                        {billingInfo.usage.generations}
                      </div>
                      <div className="text-slate-400 text-sm">
                        of{" "}
                        {currentPlan.limits.generations === -1
                          ? "∞"
                          : currentPlan.limits.generations}{" "}
                        this month
                      </div>
                    </div>
                  </div>

                  {/* Enhanced Progress Bar */}
                  <div className="relative">
                    <div className="w-full bg-slate-700/70 rounded-full h-4 overflow-hidden shadow-inner">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ease-out ${
                          usagePercentage > 90
                            ? "bg-gradient-to-r from-red-500 via-red-400 to-red-600 shadow-lg shadow-red-500/20"
                            : usagePercentage > 70
                              ? "bg-gradient-to-r from-yellow-500 via-orange-400 to-orange-600 shadow-lg shadow-orange-500/20"
                              : "bg-gradient-to-r from-blue-500 via-cyan-400 to-blue-600 shadow-lg shadow-blue-500/20"
                        }`}
                        style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                      />
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-white text-xs font-semibold drop-shadow-lg">
                        {Math.round(usagePercentage)}% used
                      </span>
                    </div>
                  </div>

                  {/* Usage insights */}
                  <div className="flex justify-between items-center mt-4 text-sm">
                    <span className="text-slate-400">
                      Average:{" "}
                      {Math.round(
                        billingInfo.usage.generations / new Date().getDate(),
                      )}{" "}
                      per day
                    </span>
                    <span
                      className={`font-medium ${
                        usagePercentage > 80
                          ? "text-amber-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {currentPlan.limits.generations === -1
                        ? "Unlimited remaining"
                        : `${currentPlan.limits.generations - billingInfo.usage.generations} remaining`}
                    </span>
                  </div>
                </div>

                {/* Upgrade prompt for high usage or free plan */}
                {(usagePercentage > 80 || currentPlan.id === "free") && (
                  <div className="relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-amber-600/20 to-orange-600/20 rounded-2xl blur"></div>
                    <div className="relative bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/30 rounded-2xl p-6">
                      <div className="flex items-start gap-4">
                        <div className="p-3 bg-amber-500/20 rounded-xl border border-amber-500/30">
                          <ClockIcon className="h-6 w-6 text-amber-400" />
                        </div>
                        <div className="flex-1">
                          <h3 className="text-amber-300 font-bold text-lg mb-2">
                            {usagePercentage > 80
                              ? "Approaching Your Limit"
                              : "Ready to Scale Up?"}
                          </h3>
                          <p className="text-amber-200/80 mb-4 leading-relaxed">
                            {usagePercentage > 80
                              ? `You're using ${Math.round(usagePercentage)}% of your monthly quota. Upgrade now to keep creating without interruption.`
                              : "Unlock unlimited generations, premium templates, and advanced AI features to supercharge your content creation."}
                          </p>
                          <button
                            onClick={handleUpgrade}
                            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-semibold rounded-xl transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl"
                          >
                            <span>Upgrade Now</span>
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M13 7l5 5m0 0l-5 5m5-5H6"
                              />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Enhanced Subscription Plans with Landing Page Design */}
          <div id="plans-section" className="relative">
            {/* Background Elements */}
            <div className="absolute inset-0">
              <div className="absolute top-0 left-1/4 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl"></div>
              <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl"></div>
            </div>

            <div className="relative z-10">
              <div className="text-center mb-16">
                <div className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-sky-500/20 to-indigo-500/20 border border-sky-500/30 rounded-full text-sky-300 text-sm font-medium mb-8">
                  <StarIcon className="h-5 w-5 mr-3" />
                  Simple, transparent pricing
                </div>

                <h2 className="text-5xl md:text-6xl font-black text-white mb-6">
                  <span className="bg-gradient-to-r from-sky-400 to-cyan-400 bg-clip-text text-transparent">
                    Choose Your Plan
                  </span>
                </h2>

                <p className="text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed mb-8">
                  Start free, scale as you grow. No hidden fees, cancel anytime.
                </p>

                {/* Enhanced Billing Toggle */}
                <div className="inline-flex items-center p-1 bg-slate-800/50 border border-slate-700 rounded-xl">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleBillingIntervalChange("monthly");
                    }}
                    className={`px-6 py-3 rounded-lg font-medium transition-all ${
                      billingInterval === "monthly"
                        ? "bg-gradient-to-r from-sky-500 to-purple-500 text-white shadow-lg"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleBillingIntervalChange("yearly");
                    }}
                    className={`px-6 py-3 rounded-lg font-medium transition-all relative ${
                      billingInterval === "yearly"
                        ? "bg-gradient-to-r from-sky-500 to-purple-500 text-white shadow-lg"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Yearly
                    <span className="absolute -top-2 -right-2 px-2 py-1 bg-sky-500 text-white text-xs rounded-full">
                      Save 20%
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-1 md:gap-8 max-w-6xl mx-auto mt-8 mobile-pricing-cards">
                {SUBSCRIPTION_PLANS.filter((plan) => {
                  if (plan.id === "free") return true; // Always show free plan
                  // Skip enterprise plan for main 3-column display
                  if (plan.id === "enterprise") return false;
                  return billingInterval === "yearly"
                    ? plan.interval === "year"
                    : plan.interval === "month";
                }).map((plan) => {
                  const isCurrentPlan = plan.id === currentPlan.id;
                  const isSelected = selectedPlan === plan.id;
                  const planGradient =
                    plan.id === "free"
                      ? "from-slate-600 to-slate-700"
                      : plan.popular
                        ? "from-sky-500 to-indigo-600"
                        : plan.id === "enterprise"
                          ? "from-purple-500 to-pink-600"
                          : "from-violet-500 to-purple-600";

                  return (
                    <div
                      key={plan.id}
                      className={`group relative bg-gradient-to-br from-slate-800/40 to-slate-900/40 backdrop-blur-xl rounded-md md:rounded-3xl border p-1.5 md:p-8 transition-all duration-500 hover:scale-105 pricing-card ${
                        plan.popular
                          ? "border-sky-500/50 ring-2 ring-sky-500/20"
                          : isCurrentPlan
                            ? "border-green-500/50 ring-2 ring-green-500/20"
                            : "border-slate-700/50 hover:border-slate-600/50"
                      }`}
                    >
                      {/* Popular Badge */}
                      {plan.popular && (
                        <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 z-20">
                          <div className="bg-gradient-to-r from-sky-500 to-indigo-600 text-white px-6 py-2 rounded-full text-sm font-bold shadow-lg hover:shadow-xl transition-all duration-300">
                            Most Popular
                          </div>
                        </div>
                      )}

                      {/* Current Plan Badge */}
                      {isCurrentPlan && (
                        <div className="absolute -top-4 right-6 z-20" />
                      )}

                      {/* Background Gradient */}
                      <div
                        className={`absolute inset-0 bg-gradient-to-br ${planGradient} opacity-0 group-hover:opacity-5 transition-opacity duration-500`}
                      ></div>

                      <div className="relative z-10">
                        {/* Header */}
                        <div className="text-center mb-8">
                          <h3 className="text-2xl font-bold text-white mb-2">
                            {plan.name}
                          </h3>
                          <p className="text-slate-400 text-sm mb-6">
                            {plan.description}
                          </p>

                          <div className="mb-6">
                            {billingInterval === "yearly" &&
                            plan.interval === "year" ? (
                              <div>
                                <div className="mb-2">
                                  <span className="text-4xl font-black text-white">
                                    ${Math.round(plan.price / 12)}
                                  </span>
                                  <span className="text-white text-lg font-medium">
                                    /mo
                                  </span>
                                </div>
                                <div className="text-sky-400 font-medium">
                                  Billed yearly (${plan.price})
                                </div>
                              </div>
                            ) : billingInterval === "monthly" &&
                              plan.interval === "month" ? (
                              <div>
                                <span className="text-4xl font-black text-white">
                                  ${plan.price}
                                </span>
                                {plan.price > 0 && (
                                  <span className="text-slate-400 text-lg font-medium">
                                    /{plan.interval}
                                  </span>
                                )}
                              </div>
                            ) : null}
                          </div>
                        </div>

                        {/* Features */}
                        <ul className="space-y-4 mb-8">
                          {plan.features.map((feature, featureIndex) => (
                            <li
                              key={`${plan.id}-feature-${featureIndex}-${feature.slice(0, 10)}`}
                              className="flex items-center text-slate-300"
                            >
                              <CheckCircleIcon className="h-5 w-5 text-sky-400 mr-3 flex-shrink-0" />
                              <span className="text-sm">{feature}</span>
                            </li>
                          ))}
                        </ul>

                        {/* CTA Button */}
                        <div className="space-y-3">
                          {isCurrentPlan ? (
                            <>
                              <div className="w-full py-4 px-6 bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/30 text-green-400 rounded-xl font-bold text-center">
                                ✓ Your Current Plan
                              </div>
                              {billingInfo.subscription && (
                                <button
                                  onClick={handleManageBilling}
                                  disabled={isProcessing}
                                  className="w-full py-3 px-6 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-medium transition-all duration-200 flex items-center justify-center space-x-2"
                                >
                                  <CreditCardIcon className="h-5 w-5" />
                                  <span>Manage Billing</span>
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              onClick={() =>
                                plan.id === "enterprise"
                                  ? window.open(
                                      "mailto:sales@creategen.ai?subject=Enterprise%20Plan%20Inquiry",
                                      "_blank",
                                    )
                                  : handleUpgrade(plan.id)
                              }
                              disabled={isProcessing || plan.id === "free"}
                              className={`w-full py-4 rounded-2xl font-bold text-lg transition-all duration-300 ${
                                plan.id === "free"
                                  ? "border-2 border-slate-600 text-slate-400 cursor-not-allowed"
                                  : plan.popular
                                    ? "bg-gradient-to-r from-sky-500 to-purple-500 hover:from-sky-600 hover:to-purple-600 text-white shadow-lg hover:shadow-xl transform hover:scale-105"
                                    : plan.id === "enterprise"
                                      ? "bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white shadow-lg hover:shadow-xl transform hover:scale-105"
                                      : "border-2 border-slate-600 text-slate-300 hover:text-white hover:border-slate-500 hover:bg-slate-800/50"
                              } ${isSelected ? "opacity-50" : ""}`}
                            >
                              {isSelected ? (
                                <div className="flex items-center justify-center space-x-2">
                                  <LoadingSpinner />
                                  <span>Processing...</span>
                                </div>
                              ) : plan.id === "free" ? (
                                "Get Started Free"
                              ) : plan.id === "enterprise" ? (
                                "Contact Sales"
                              ) : (
                                `Upgrade to ${plan.name}`
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Enterprise Plan - Separate Section */}
              <div className="mt-16 max-w-4xl mx-auto">
                <div className="text-center mb-8">
                  <h3 className="text-3xl font-bold text-white mb-4">
                    <span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                      Need Something Bigger?
                    </span>
                  </h3>
                  <p className="text-slate-300 text-lg">
                    For large organizations and enterprises with custom
                    requirements
                  </p>
                </div>

                {billingInterval === "yearly" ? (
                  // Simplified yearly enterprise section
                  <div className="group relative bg-gradient-to-br from-slate-800/40 to-slate-900/40 backdrop-blur-xl rounded-3xl border border-purple-500/30 p-8 transition-all duration-500 hover:scale-105 hover:border-purple-400/50 overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-pink-600/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                    <div className="relative z-10 grid md:grid-cols-2 gap-8 items-center">
                      {/* Left Side - Plan Info */}
                      <div>
                        <div className="flex items-center gap-3 mb-4">
                          <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl flex items-center justify-center">
                            <StarIcon className="h-6 w-6 text-white" />
                          </div>
                          <div>
                            <h4 className="text-2xl font-bold text-white">
                              Enterprise
                            </h4>
                            <p className="text-slate-400">
                              Custom solutions for large organizations
                            </p>
                          </div>
                        </div>

                        <div className="mb-6">
                          <div className="flex items-baseline gap-2 mb-2">
                            <span className="text-4xl font-black text-white">
                              $2,870
                            </span>
                            <span className="text-slate-400 text-lg">
                              /year
                            </span>
                          </div>
                          <p className="text-sm text-purple-400 font-medium">
                            Save 20% with yearly billing
                          </p>
                          <p className="text-sm text-slate-500 mt-1">
                            Custom pricing available for larger teams
                          </p>
                        </div>

                        {/* Enterprise Features in 2 columns */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-6">
                          {[
                            "Unlimited AI generations",
                            "Everything in Agency Pro",
                            "Unlimited team members",
                            "Custom AI model training",
                            "Advanced API with higher rate limits",
                            "Custom integrations & workflows",
                            "Dedicated infrastructure",
                            "24/7 priority support"
                          ].map((feature, featureIndex) => (
                            <div
                              key={`enterprise-yearly-${featureIndex}`}
                              className="flex items-center text-slate-300"
                            >
                              <CheckCircleIcon className="h-4 w-4 text-purple-400 mr-2 flex-shrink-0" />
                              <span className="text-sm">{feature}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Right Side - CTA */}
                      <div className="text-center">
                        <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 border border-purple-500/20 rounded-2xl p-8">
                          <h5 className="text-xl font-bold text-white mb-4">
                            Ready to Scale?
                          </h5>
                          <p className="text-slate-300 mb-6 leading-relaxed">
                            Get custom pricing, dedicated support, and
                            enterprise-grade features tailored to your
                            organization's needs.
                          </p>

                          <button
                            onClick={() =>
                              window.open(
                                "mailto:sales@creategen.ai?subject=Enterprise%20Plan%20Inquiry",
                                "_blank",
                              )
                            }
                            className="w-full py-4 rounded-2xl font-bold text-lg transition-all duration-300 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white shadow-lg hover:shadow-xl transform hover:scale-105"
                          >
                            Contact Sales
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  // Original monthly enterprise section
                  SUBSCRIPTION_PLANS.filter(
                    (plan) => plan.id === "enterprise",
                  ).map((plan) => {
                    const isCurrentPlan = plan.id === currentPlan.id;
                    const isSelected = selectedPlan === plan.id;

                    return (
                      <div
                        key={plan.id}
                        className="group relative bg-gradient-to-br from-slate-800/40 to-slate-900/40 backdrop-blur-xl rounded-3xl border border-purple-500/30 p-8 transition-all duration-500 hover:scale-105 hover:border-purple-400/50 overflow-hidden"
                      >
                        {/* Background Gradient */}
                        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-pink-600/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                        {/* Current Plan Badge */}
                        {isCurrentPlan && (
                          <div className="absolute -top-4 right-6 z-20">
                            <div className="bg-gradient-to-r from-green-500 to-emerald-600 text-white text-sm font-bold px-4 py-2 rounded-full shadow-lg hover:shadow-xl transition-all duration-300">
                              ✓ Current
                            </div>
                          </div>
                        )}

                        <div className="relative z-10 grid md:grid-cols-2 gap-8 items-center">
                          {/* Left Side - Plan Info */}
                          <div>
                            <div className="flex items-center gap-3 mb-4">
                              <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl flex items-center justify-center">
                                <StarIcon className="h-6 w-6 text-white" />
                              </div>
                              <div>
                                <h4 className="text-2xl font-bold text-white">
                                  {plan.name}
                                </h4>
                                <p className="text-slate-400">
                                  {plan.description}
                                </p>
                              </div>
                            </div>

                            <div className="mb-6">
                              <div className="flex items-baseline gap-2 mb-2">
                                <span className="text-4xl font-black text-white">
                                  ${plan.price}
                                </span>
                                <span className="text-slate-400 text-lg">
                                  /{plan.interval}
                                </span>
                              </div>
                              <p className="text-sm text-slate-500">
                                Custom pricing available for larger teams
                              </p>
                            </div>

                            {/* Enterprise Features in 2 columns */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-6">
                              {plan.features
                                .slice(0, 8)
                                .map((feature, featureIndex) => (
                                  <div
                                    key={`enterprise-${featureIndex}`}
                                    className="flex items-center text-slate-300"
                                  >
                                    <CheckCircleIcon className="h-4 w-4 text-purple-400 mr-2 flex-shrink-0" />
                                    <span className="text-sm">{feature}</span>
                                  </div>
                                ))}
                            </div>
                          </div>

                          {/* Right Side - CTA */}
                          <div className="text-center">
                            <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 border border-purple-500/20 rounded-2xl p-8">
                              <h5 className="text-xl font-bold text-white mb-4">
                                Ready to Scale?
                              </h5>
                              <p className="text-slate-300 mb-6 leading-relaxed">
                                Get custom pricing, dedicated support, and
                                enterprise-grade features tailored to your
                                organization's needs.
                              </p>

                              {isCurrentPlan ? (
                                <>
                                  <div className="w-full py-4 px-6 bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/30 text-green-400 rounded-xl font-bold text-center mb-4">
                                    ✓ Your Current Plan
                                  </div>
                                  {billingInfo.subscription && (
                                    <button
                                      onClick={handleManageBilling}
                                      disabled={isProcessing}
                                      className="w-full py-3 px-6 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-medium transition-all duration-200 flex items-center justify-center space-x-2"
                                    >
                                      <CreditCardIcon className="h-5 w-5" />
                                      <span>Manage Billing</span>
                                    </button>
                                  )}
                                </>
                              ) : (
                                <button
                                  onClick={() =>
                                    window.open(
                                      "mailto:sales@creategen.ai?subject=Enterprise%20Plan%20Inquiry",
                                      "_blank",
                                    )
                                  }
                                  className="w-full py-4 rounded-2xl font-bold text-lg transition-all duration-300 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white shadow-lg hover:shadow-xl transform hover:scale-105"
                                >
                                  Contact Sales
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Credit Packs Section */}
              <div className="mt-24">
                <div className="text-center mb-16">
                  <div className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 rounded-full text-emerald-300 text-sm font-medium mb-8">
                    <StarIcon className="h-5 w-5 mr-3" />
                    One-time credits
                  </div>

                  <h2 className="text-5xl md:text-6xl font-black text-white mb-6">
                    <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                      Credit Packs
                    </span>
                  </h2>

                  <p className="text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
                    Need extra credits? Purchase one-time credit packs for
                    additional content generation.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
                  {/* Starter Pack */}
                  <div className="group relative bg-gradient-to-br from-slate-800/40 to-slate-900/40 backdrop-blur-xl rounded-2xl border border-slate-700/50 hover:border-emerald-500/50 p-6 transition-all duration-500 hover:scale-105">
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl"></div>

                    <div className="relative z-10 text-center">
                      <div className="w-12 h-12 bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-xl flex items-center justify-center mx-auto mb-4">
                        <span className="text-white font-bold text-lg">25</span>
                      </div>

                      <h3 className="text-xl font-bold text-white mb-2">
                        Starter Pack
                      </h3>
                      <p className="text-slate-400 text-sm mb-4">
                        Perfect for small projects
                      </p>

                      <div className="mb-6">
                        <span className="text-3xl font-black text-white">
                          $3
                        </span>
                        <p className="text-emerald-400 text-sm font-medium mt-1">
                          25 Credits
                        </p>
                      </div>

                      <button className="w-full py-3 px-4 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-600 hover:to-cyan-600 text-white rounded-xl font-medium transition-all duration-200 transform hover:scale-105">
                        Buy Now
                      </button>
                    </div>
                  </div>

                  {/* Creator Pack */}
                  <div className="group relative bg-gradient-to-br from-slate-800/40 to-slate-900/40 backdrop-blur-xl rounded-2xl border border-blue-500/50 ring-2 ring-blue-500/20 p-6 transition-all duration-500 hover:scale-105">
                    {/* Popular Badge */}
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 z-20">
                      <div className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white px-4 py-1 rounded-full text-xs font-bold shadow-lg">
                        Popular
                      </div>
                    </div>

                    <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-indigo-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl"></div>

                    <div className="relative z-10 text-center">
                      <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-xl flex items-center justify-center mx-auto mb-4">
                        <span className="text-white font-bold text-lg">
                          100
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-white mb-2">
                        Creator Pack
                      </h3>
                      <p className="text-slate-400 text-sm mb-4">
                        Great value for creators
                      </p>

                      <div className="mb-6">
                        <span className="text-3xl font-black text-white">
                          $8
                        </span>
                        <p className="text-blue-400 text-sm font-medium mt-1">
                          100 Credits
                        </p>
                      </div>

                      <button className="w-full py-3 px-4 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white rounded-xl font-medium transition-all duration-200 transform hover:scale-105">
                        Buy Now
                      </button>
                    </div>
                  </div>

                  {/* Pro Pack */}
                  <div className="group relative bg-gradient-to-br from-slate-800/40 to-slate-900/40 backdrop-blur-xl rounded-2xl border border-slate-700/50 hover:border-purple-500/50 p-6 transition-all duration-500 hover:scale-105">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-violet-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl"></div>

                    <div className="relative z-10 text-center">
                      <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-violet-500 rounded-xl flex items-center justify-center mx-auto mb-4">
                        <span className="text-white font-bold text-lg">
                          300
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-white mb-2">
                        Pro Pack
                      </h3>
                      <p className="text-slate-400 text-sm mb-4">
                        For professional work
                      </p>

                      <div className="mb-6">
                        <span className="text-3xl font-black text-white">
                          $19
                        </span>
                        <p className="text-purple-400 text-sm font-medium mt-1">
                          300 Credits
                        </p>
                      </div>

                      <button className="w-full py-3 px-4 bg-gradient-to-r from-purple-500 to-violet-500 hover:from-purple-600 hover:to-violet-600 text-white rounded-xl font-medium transition-all duration-200 transform hover:scale-105">
                        Buy Now
                      </button>
                    </div>
                  </div>

                  {/* Studio Pack */}
                  <div className="group relative bg-gradient-to-br from-slate-800/40 to-slate-900/40 backdrop-blur-xl rounded-2xl border border-slate-700/50 hover:border-pink-500/50 p-6 transition-all duration-500 hover:scale-105">
                    <div className="absolute inset-0 bg-gradient-to-br from-pink-500/5 to-rose-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl"></div>

                    <div className="relative z-10 text-center">
                      <div className="w-12 h-12 bg-gradient-to-r from-pink-500 to-rose-500 rounded-xl flex items-center justify-center mx-auto mb-4">
                        <span className="text-white font-bold text-lg">
                          750
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-white mb-2">
                        Studio Pack
                      </h3>
                      <p className="text-slate-400 text-sm mb-4">
                        Maximum value pack
                      </p>

                      <div className="mb-6">
                        <span className="text-3xl font-black text-white">
                          $39
                        </span>
                        <p className="text-pink-400 text-sm font-medium mt-1">
                          750 Credits
                        </p>
                      </div>

                      <button className="w-full py-3 px-4 bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white rounded-xl font-medium transition-all duration-200 transform hover:scale-105">
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>

                {/* Credit Pack Features */}
                <div className="text-center mt-12">
                  <div className="flex flex-wrap justify-center items-center gap-8 text-slate-400 text-sm">
                    <div className="flex items-center gap-2">
                      <CheckCircleIcon className="h-5 w-5 text-emerald-400" />
                      <span>Credits never expire</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ClockIcon className="h-5 w-5 text-emerald-400" />
                      <span>Instant delivery</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StarIcon className="h-5 w-5 text-emerald-400" />
                      <span>Works with any plan</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Trust Indicators */}
              <div className="text-center mt-16">
                <div className="flex flex-wrap justify-center items-center gap-8 text-slate-400 text-sm">
                  <div className="flex items-center gap-2">
                    <ShieldCheckIcon className="h-5 w-5 text-sky-400" />
                    <span>30-day money-back guarantee</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <DocumentTextIcon className="h-5 w-5 text-sky-400" />
                    <span>Cancel anytime</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StarIcon className="h-5 w-5 text-yellow-400" />
                    <span>99.9% uptime SLA</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ClockIcon className="h-5 w-5 text-purple-400" />
                    <span>Instant activation</span>
                  </div>
                </div>
              </div>

              {/* Additional Info Cards */}
              <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center p-6 bg-slate-800/20 rounded-xl border border-slate-700/50 hover:border-slate-600/50 transition-all duration-300">
                  <ShieldCheckIcon className="h-8 w-8 text-green-400 mx-auto mb-3" />
                  <h4 className="font-semibold text-white mb-2">
                    Secure Payments
                  </h4>
                  <p className="text-slate-400 text-sm">
                    All payments processed securely through Stripe with 256-bit
                    SSL encryption
                  </p>
                </div>
                <div className="text-center p-6 bg-slate-800/20 rounded-xl border border-slate-700/50 hover:border-slate-600/50 transition-all duration-300">
                  <DocumentTextIcon className="h-8 w-8 text-blue-400 mx-auto mb-3" />
                  <h4 className="font-semibold text-white mb-2">
                    No Hidden Fees
                  </h4>
                  <p className="text-slate-400 text-sm">
                    Transparent pricing with no setup fees, hidden charges, or
                    surprise costs
                  </p>
                </div>
                <div className="text-center p-6 bg-slate-800/20 rounded-xl border border-slate-700/50 hover:border-slate-600/50 transition-all duration-300">
                  <ClockIcon className="h-8 w-8 text-purple-400 mx-auto mb-3" />
                  <h4 className="font-semibold text-white mb-2">
                    Instant Activation
                  </h4>
                  <p className="text-slate-400 text-sm">
                    Upgrades take effect immediately - start creating with
                    premium features right away
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BillingPage;
