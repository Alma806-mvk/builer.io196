import React, { useState } from "react";

interface PremiumUpgradeProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: (plan: "pro" | "enterprise") => void;
  currentPlan?: "free" | "pro" | "enterprise";
}

interface PricingPlan {
  id: "free" | "pro" | "enterprise";
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  highlighted?: boolean;
  buttonText: string;
  savings?: string;
}

export const PremiumUpgrade: React.FC<PremiumUpgradeProps> = ({
  isOpen,
  onClose,
  onUpgrade,
  currentPlan = "free",
}) => {
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">(
    "monthly",
  );

  const pricingPlans: PricingPlan[] = [
    {
      id: "free",
      name: "Free",
      price: "$0",
      period: "forever",
      description: "Basic trend analysis for getting started",
      features: [
        "Basic trend analysis",
        "Up to 5 searches per day",
        "Standard trend data",
        "Basic export (JSON)",
        "Community support",
      ],
      buttonText: "Current Plan",
    },
    {
      id: "pro",
      name: "Pro",
      price: billingPeriod === "monthly" ? "$29" : "$290",
      period: billingPeriod === "monthly" ? "/month" : "/year",
      description: "Advanced analytics for content creators and marketers",
      features: [
        "Unlimited trend searches",
        "Advanced analytics dashboard",
        "AI-powered recommendations",
        "Competitor analysis",
        "Sentiment tracking",
        "Optimal timing insights",
        "Premium hashtag suggestions",
        "Export to PDF, Excel, PowerPoint",
        "Priority support",
        "Custom reports",
        "Real-time alerts",
      ],
      highlighted: true,
      buttonText: "Upgrade to Pro",
      savings: billingPeriod === "yearly" ? "Save $58/year" : undefined,
    },
    {
      id: "enterprise",
      name: "Enterprise",
      price: billingPeriod === "monthly" ? "$99" : "$990",
      period: billingPeriod === "monthly" ? "/month" : "/year",
      description: "Complete solution for teams and agencies",
      features: [
        "Everything in Pro",
        "Team collaboration tools",
        "White-label reports",
        "API access",
        "Custom integrations",
        "Dedicated account manager",
        "Advanced security",
        "SSO integration",
        "Custom AI models",
        "Priority development requests",
      ],
      buttonText: "Contact Sales",
      savings: billingPeriod === "yearly" ? "Save $198/year" : undefined,
    },
  ];

  const testimonials = [
    {
      name: "Sarah Chen",
      role: "Content Creator",
      avatar: "👩‍💼",
      text: "This tool helped me increase my engagement by 300%. The trend predictions are incredibly accurate!",
    },
    {
      name: "Marcus Johnson",
      role: "Marketing Director",
      avatar: "👨‍💼",
      text: "The competitor analysis feature alone pays for itself. We've discovered so many content gaps.",
    },
    {
      name: "Elena Rodriguez",
      role: "Social Media Manager",
      avatar: "👩‍💻",
      text: "The AI recommendations are spot-on. It's like having a data scientist on my team.",
    },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="relative p-8 bg-gradient-to-r from-purple-900/50 via-blue-900/50 to-teal-900/50">
          <button
            onClick={onClose}
            className="absolute top-6 right-6 text-slate-400 hover:text-white text-2xl"
          >
            ×
          </button>
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-purple-500 to-blue-600 rounded-full mb-4">
              <span className="text-2xl">🚀</span>
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">
              Unlock Premium Trend Analysis
            </h1>
            <p className="text-slate-300 text-lg">
              Get deeper insights, competitor analysis, and AI-powered
              recommendations
            </p>
          </div>
        </div>

        {/* Billing Toggle */}
        <div className="px-8 pt-6">
          <div className="flex items-center justify-center space-x-4 mb-8">
            <span
              className={`text-sm ${billingPeriod === "monthly" ? "text-white" : "text-slate-400"}`}
            >
              Monthly
            </span>
            <button
              onClick={() =>
                setBillingPeriod(
                  billingPeriod === "monthly" ? "yearly" : "monthly",
                )
              }
              className="relative w-14 h-7 bg-slate-700 rounded-full transition-colors duration-200"
            >
              <div
                className={`absolute top-1 w-5 h-5 bg-purple-500 rounded-full transition-transform duration-200 ${
                  billingPeriod === "yearly" ? "translate-x-8" : "translate-x-1"
                }`}
              ></div>
            </button>
            <span
              className={`text-sm ${billingPeriod === "yearly" ? "text-white" : "text-slate-400"}`}
            >
              Yearly
            </span>
            {billingPeriod === "yearly" && (
              <span className="bg-emerald-500/20 text-emerald-300 px-2 py-1 rounded-full text-xs font-semibold">
                Save 20%
              </span>
            )}
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="px-8 pb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {pricingPlans.map((plan) => (
              <div
                key={plan.id}
                className={`relative p-6 rounded-xl border transition-all duration-200 ${
                  plan.highlighted
                    ? "border-purple-500 bg-gradient-to-br from-purple-900/20 to-blue-900/20 scale-105"
                    : "border-slate-700 bg-slate-800/50 hover:border-slate-600"
                } ${currentPlan === plan.id ? "ring-2 ring-emerald-500" : ""}`}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <span className="bg-gradient-to-r from-purple-500 to-blue-500 text-white px-4 py-1 rounded-full text-sm font-semibold">
                      Most Popular
                    </span>
                  </div>
                )}

                <div className="text-center mb-6">
                  <h3 className="text-xl font-bold text-white mb-2">
                    {plan.name}
                  </h3>
                  <div className="mb-2">
                    <span className="text-3xl font-bold text-white">
                      {plan.price}
                    </span>
                    <span className="text-slate-400">{plan.period}</span>
                  </div>
                  {plan.savings && (
                    <span className="text-emerald-400 text-sm font-semibold">
                      {plan.savings}
                    </span>
                  )}
                  <p className="text-slate-400 text-sm mt-2">
                    {plan.description}
                  </p>
                </div>

                <ul className="space-y-3 mb-6">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-start space-x-2">
                      <span className="text-emerald-400 mt-0.5">✓</span>
                      <span className="text-slate-300 text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>

                <button
                  onClick={() => {
                    if (plan.id !== "free" && currentPlan !== plan.id) {
                      onUpgrade(plan.id as "pro" | "enterprise");
                    }
                  }}
                  disabled={currentPlan === plan.id}
                  className={`w-full py-3 rounded-lg font-semibold transition-all duration-200 ${
                    currentPlan === plan.id
                      ? "bg-emerald-600 text-white cursor-default"
                      : plan.highlighted
                        ? "bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white"
                        : "bg-slate-700 hover:bg-slate-600 text-white"
                  }`}
                >
                  {currentPlan === plan.id ? "Current Plan" : plan.buttonText}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Features Comparison */}
        <div className="px-8 pb-8">
          <h2 className="text-2xl font-bold text-white text-center mb-8">
            Why Choose Premium?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🎯</span>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                AI-Powered Insights
              </h3>
              <p className="text-slate-400 text-sm">
                Get personalized content recommendations based on trending data
                and audience behavior.
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">⚡</span>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Real-Time Analytics
              </h3>
              <p className="text-slate-400 text-sm">
                Monitor trends as they happen with live data updates and instant
                notifications.
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-orange-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🏆</span>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Competitive Edge
              </h3>
              <p className="text-slate-400 text-sm">
                Stay ahead with competitor analysis and market positioning
                insights.
              </p>
            </div>
          </div>
        </div>

        {/* Testimonials */}
        <div className="px-8 pb-8">
          <h2 className="text-2xl font-bold text-white text-center mb-8">
            What Our Users Say
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((testimonial, index) => (
              <div
                key={index}
                className="p-6 bg-slate-800/50 rounded-xl border border-slate-700/50"
              >
                <div className="flex items-center space-x-3 mb-4">
                  <span className="text-2xl">{testimonial.avatar}</span>
                  <div>
                    <h4 className="font-semibold text-white">
                      {testimonial.name}
                    </h4>
                    <p className="text-slate-400 text-sm">{testimonial.role}</p>
                  </div>
                </div>
                <p className="text-slate-300 text-sm italic">
                  "{testimonial.text}"
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Money Back Guarantee */}
        <div className="px-8 pb-8">
          <div className="bg-gradient-to-r from-emerald-900/30 to-teal-900/30 rounded-xl p-6 border border-emerald-500/30">
            <div className="text-center">
              <span className="text-3xl mb-4 block">💰</span>
              <h3 className="text-lg font-semibold text-white mb-2">
                30-Day Money Back Guarantee
              </h3>
              <p className="text-slate-300 text-sm">
                Try premium risk-free. If you're not completely satisfied, get a
                full refund within 30 days.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
