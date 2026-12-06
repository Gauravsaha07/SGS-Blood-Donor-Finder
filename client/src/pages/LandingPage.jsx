import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  HeartHandshake,
  Lock,
  MapPin,
  Menu,
  MessageSquare,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { publicApi } from "../api/endpoints";
import { useAuth } from "../context/AuthContext";
import {
  BLOOD_COMPATIBILITY,
  BLOOD_GROUPS,
  DONATES_TO,
  MEDICAL_DISCLAIMER,
} from "../constants/bloodRules";
import { Logo } from "../components/layout/Logo";
import { ThemeToggle } from "../components/ui/ThemeToggle";

const AnimatedCounter = ({ value, reducedMotion }) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Number(value) || 0;
    if (reducedMotion || target === 0) {
      setDisplay(target);
      return;
    }
    let frame = null;
    const start = performance.now();
    const duration = 900;

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reducedMotion]);

  return <span>{display.toLocaleString("en-IN")}</span>;
};

const SAMPLE_AI_MATCHES = [
  {
    rank: 1,
    label: "Sample Donor A (Illustration)",
    bloodGroup: "O-",
    match: "Compatible Universal Donor",
    distance: "1.8 km • ~7 min",
    reason:
      "Closest eligible donor within 2 km, confirmed active recently with consistent response history.",
  },
  {
    rank: 2,
    label: "Sample Donor B (Illustration)",
    bloodGroup: "A+",
    match: "Exact Group Match",
    distance: "3.1 km • ~11 min",
    reason:
      "Exact A+ blood group match, 140+ days since last donation, and strong responsiveness.",
  },
  {
    rank: 3,
    label: "Sample Donor C (Illustration)",
    bloodGroup: "A+",
    match: "Exact Group Match",
    distance: "4.6 km • ~15 min",
    reason:
      "Verified eligible donor near the hospital corridor with multiple confirmed past donations.",
  },
];

const FAQS = [
  {
    q: "Is my phone number or home address visible to other users?",
    a: "Never. Phone numbers, emails, and exact coordinates are never returned in donor search results or public pages. On the map, donors appear only as approximate ~500m neighborhood circles. After accepting a request, a donor may choose to share their contact inside private chat.",
  },
  {
    q: "How does BloodConnect decide who is eligible to donate?",
    a: "The platform enforces age 18–65, minimum weight 45 kg, and recovery gaps of 90 days (male) or 120 days (female/other) since the last confirmed donation. Final medical eligibility is always decided at hospital blood bank screening.",
  },
  {
    q: "What happens if no donor accepts within the first few minutes?",
    a: "BloodConnect uses automatic smart radius escalation: it alerts eligible donors within 5 km immediately, expands to 15 km after 10 minutes, and expands to 50 km after 30 minutes if units are still unfulfilled.",
  },
  {
    q: "Can a requester also become a donor later?",
    a: "Yes! Any patient or family requester can upgrade to a verified Blood Donor anytime from Account Settings, and registered donors can also create emergency blood requests for their own family.",
  },
];

export const LandingPage = () => {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState("A+");
  const [openFaq, setOpenFaq] = useState(0);
  const [activeAiSample, setActiveAiSample] = useState(0);

  const { data: stats, isError: statsError } = useQuery({
    queryKey: ["public-stats"],
    queryFn: publicApi.stats,
    retry: 1,
    staleTime: 60000,
  });

  const hasLiveStats =
    stats &&
    !statsError &&
    (stats.totalDonors > 0 || stats.availableDonors > 0 || stats.requestsFulfilled > 0);

  const revealProps = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 20 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.2 },
          transition: { duration: 0.45, delay },
        };

  const canReceiveFrom = BLOOD_COMPATIBILITY[selectedGroup] || [];
  const canDonateTo = DONATES_TO[selectedGroup] || [];

  const navLinks = [
    { href: "#find-donors", label: "Find Donors" },
    { href: "#how-it-works", label: "How It Works" },
    { href: "#emergency-guide", label: "Emergency Guide" },
    { href: "#about", label: "About" },
  ];

  const requestBloodTarget = user
    ? user.phoneVerified
      ? "/app/requests/new"
      : "/verify-phone"
    : "/register?role=requester";

  const donorCtaTarget = user
    ? user.phoneVerified
      ? user.role === "donor"
        ? "/app/overview"
        : "/app/account?tab=donor"
      : "/verify-phone"
    : "/register?role=donor";

  return (
    <div className="min-h-screen bg-surface text-ink overflow-x-hidden">
      {/* 1. Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b bg-surface-card/85 backdrop-blur-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#" className="focus-ring rounded-xl">
            <Logo />
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-semibold text-ink-muted hover:text-crimson-600 transition"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <ThemeToggle />
            {user ? (
              <Link
                to={user.role === "donor" ? "/app/overview" : "/app/requests"}
                className="focus-ring px-4 py-2 rounded-xl border text-sm font-bold text-ink hover:border-crimson-500 transition"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="focus-ring px-4 py-2 rounded-xl text-sm font-bold text-ink hover:bg-surface-muted transition"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="focus-ring px-4 py-2 rounded-xl border text-sm font-bold text-ink hover:border-crimson-500 transition"
                >
                  Register
                </Link>
              </>
            )}
            <Link
              to={requestBloodTarget}
              className="focus-ring px-4 py-2 rounded-xl bg-crimson-600 text-white text-sm font-bold shadow-glow hover:bg-crimson-700 transition"
            >
              I need blood
            </Link>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle menu"
              className="focus-ring p-2 rounded-xl border bg-surface-card text-ink"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-surface-card px-4 py-4 space-y-3">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-ink"
              >
                {link.label}
              </a>
            ))}
            <div className="pt-3 border-t grid grid-cols-2 gap-2">
              {user ? (
                <Link
                  to={user.role === "donor" ? "/app/overview" : "/app/requests"}
                  className="col-span-2 text-center py-2.5 rounded-xl bg-crimson-600 text-white text-sm font-bold"
                >
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="text-center py-2.5 rounded-xl border text-sm font-bold text-ink"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    className="text-center py-2.5 rounded-xl border text-sm font-bold text-ink"
                  >
                    Register
                  </Link>
                  <Link
                    to={requestBloodTarget}
                    className="col-span-2 text-center py-2.5 rounded-xl bg-crimson-600 text-white text-sm font-bold"
                  >
                    I need blood
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* 2. Hero */}
      <section className="relative pt-14 pb-16 sm:pt-20 sm:pb-24 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -top-40 h-[520px] bg-gradient-to-b from-crimson-500/10 via-crimson-500/5 to-transparent pointer-events-none"
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            className="lg:col-span-7 space-y-6"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border bg-surface-card text-xs font-bold text-crimson-600 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-crimson-600 animate-ping" />
              Real-Time Emergency Blood Coordination
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-ink leading-[1.08]">
              Find verified blood donors in{" "}
              <span className="text-crimson-600">minutes</span>, not hours.
            </h1>

            <p className="text-base sm:text-lg text-ink-muted max-w-2xl leading-relaxed">
              In a medical emergency, families shouldn&apos;t lose precious hours forwarding messages on WhatsApp groups. BloodConnect alerts nearby, verified, medically eligible donors and opens a private chat the moment someone accepts.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                to={requestBloodTarget}
                className="focus-ring inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-crimson-600 text-white font-bold text-sm sm:text-base shadow-glow hover:bg-crimson-700 transition"
              >
                Request Blood Now
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={donorCtaTarget}
                className="focus-ring inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border bg-surface-card text-ink font-bold text-sm sm:text-base hover:border-crimson-500 transition"
              >
                <HeartHandshake className="w-4 h-4 text-crimson-600" />
                Become a Donor
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-semibold text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Phone numbers never exposed publicly
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-crimson-600" />
                Automatic 90 / 120-day recovery tracker
              </span>
            </div>
          </motion.div>

          {/* Animated Radar / Pulse Map Visual */}
          <motion.div
            className="lg:col-span-5"
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <div className="relative card-surface p-6 sm:p-8 overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-crimson-950 text-white border-slate-800">
              <svg
                viewBox="0 0 360 320"
                className="w-full h-auto"
                role="img"
                aria-label="Animated radar showing nearby compatible blood donors connecting to a hospital request"
              >
                {/* Subtle map grid */}
                <defs>
                  <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
                    <path
                      d="M 36 0 L 0 0 0 36"
                      fill="none"
                      stroke="rgba(148,163,184,0.12)"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="360" height="320" fill="url(#grid)" rx="16" />

                {/* Radius rings */}
                <circle cx="180" cy="155" r="45" fill="none" stroke="rgba(244,63,94,0.35)" strokeDasharray="4 4" />
                <circle cx="180" cy="155" r="92" fill="none" stroke="rgba(244,63,94,0.22)" strokeDasharray="4 4" />
                <circle cx="180" cy="155" r="136" fill="none" stroke="rgba(244,63,94,0.14)" strokeDasharray="4 4" />

                {/* Connection beams */}
                <line x1="180" y1="155" x2="95" y2="95" stroke="#fb7185" strokeWidth="2" strokeDasharray="5 4" />
                <line x1="180" y1="155" x2="275" y2="105" stroke="#34d399" strokeWidth="2.2" />
                <line x1="180" y1="155" x2="115" y2="235" stroke="#fb7185" strokeWidth="1.8" strokeDasharray="5 4" />

                {/* Center Hospital Blood-Drop Node */}
                {!shouldReduceMotion && (
                  <circle cx="180" cy="155" r="24" fill="rgba(220,38,38,0.35)">
                    <animate attributeName="r" values="20;44;20" dur="2.6s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.7;0;0.7" dur="2.6s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle cx="180" cy="155" r="24" fill="#dc2626" stroke="#fff" strokeWidth="2.5" />
                <path
                  d="M180 142 C180 142 170 153 170 160 A10 10 0 0 0 190 160 C190 153 180 142 180 142Z"
                  fill="white"
                />

                {/* Pulsing Donor Pings */}
                <g>
                  <circle cx="95" cy="95" r="16" fill="#1e293b" stroke="#fb7185" strokeWidth="2" />
                  <text x="95" y="99" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="800">
                    O+
                  </text>
                </g>

                <g>
                  {!shouldReduceMotion && (
                    <circle cx="275" cy="105" r="18" fill="rgba(52,211,153,0.35)">
                      <animate attributeName="r" values="16;28;16" dur="2s" repeatCount="indefinite" />
                      <animate attributeName="opacity" values="0.8;0;0.8" dur="2s" repeatCount="indefinite" />
                    </circle>
                  )}
                  <circle cx="275" cy="105" r="17" fill="#059669" stroke="#ecfdf5" strokeWidth="2" />
                  <text x="275" y="109" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="800">
                    O-
                  </text>
                </g>

                <g>
                  <circle cx="115" cy="235" r="16" fill="#1e293b" stroke="#fb7185" strokeWidth="2" />
                  <text x="115" y="239" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="800">
                    A+
                  </text>
                </g>

                <g opacity="0.65">
                  <circle cx="268" cy="228" r="13" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
                  <text x="268" y="232" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="700">
                    B+
                  </text>
                </g>
              </svg>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-white/10 backdrop-blur px-4 py-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <span className="font-semibold">Stage 1 (5 km) → 15 km → 50 km</span>
                </div>
                <span className="text-crimson-200 font-bold">Auto-Escalation</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 3. Live Impact Strip */}
      <section aria-label="Live Platform Metrics" className="border-y bg-surface-card py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {hasLiveStats ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
              <div>
                <p className="text-3xl sm:text-4xl font-extrabold text-ink">
                  <AnimatedCounter value={stats.totalDonors} reducedMotion={shouldReduceMotion} />
                </p>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted mt-1">
                  Verified Registered Donors
                </p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-extrabold text-emerald-600">
                  <AnimatedCounter value={stats.availableDonors} reducedMotion={shouldReduceMotion} />
                </p>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted mt-1">
                  Currently Available to Donate
                </p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-extrabold text-crimson-600">
                  <AnimatedCounter value={stats.requestsFulfilled} reducedMotion={shouldReduceMotion} />
                </p>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted mt-1">
                  Emergency Requests Fulfilled
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center py-2">
              <p className="text-sm font-bold text-ink">
                Live Community Impact Tracker
              </p>
              <p className="text-xs text-ink-muted mt-1">
                Real donor and request counts appear here automatically as verified members join and fulfill requests.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 4. The Problem vs Solution */}
      <section className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6">
        <motion.div {...revealProps()} className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-extrabold uppercase tracking-widest text-crimson-600">
            Why BloodConnect
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-ink mt-2">
            Built to replace the emergency WhatsApp scramble
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div {...revealProps(0.05)} className="card-surface p-7 border-slate-300/70 dark:border-slate-800 bg-surface-muted/40">
            <span className="inline-block px-3 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-xs font-bold text-ink-muted mb-4">
              Before: WhatsApp & Forwarded Messages
            </span>
            <ul className="space-y-3 text-sm text-ink-muted">
              <li className="flex items-start gap-2.5">
                <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                Old messages keep circulating days after the patient already received blood.
              </li>
              <li className="flex items-start gap-2.5">
                <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                No way to know who is actually near the hospital or medically eligible right now.
              </li>
              <li className="flex items-start gap-2.5">
                <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                Donors&apos; personal phone numbers get leaked across public groups forever.
              </li>
            </ul>
          </motion.div>

          <motion.div {...revealProps(0.1)} className="card-surface p-7 border-crimson-200 dark:border-crimson-900/60 bg-gradient-to-br from-crimson-50/60 to-white dark:from-crimson-950/20 dark:to-surface-card">
            <span className="inline-block px-3 py-1 rounded-full bg-crimson-600 text-white text-xs font-bold mb-4">
              With BloodConnect: Coordinated & Instant
            </span>
            <ul className="space-y-3 text-sm text-ink">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                Only verified, available, compatible donors near the hospital are alerted.
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                Automatic 90/120-day recovery tracker ensures nobody is alerted while ineligible.
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                Private in-app chat opens on acceptance—phone numbers stay hidden unless you share them.
              </li>
            </ul>
          </motion.div>
        </div>
      </section>

      {/* 5. How It Works */}
      <section id="how-it-works" className="py-16 sm:py-24 bg-surface-muted/40 border-y">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <motion.div {...revealProps()} className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-extrabold uppercase tracking-widest text-crimson-600">
              How It Works
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-ink mt-2">
              Four steps from emergency to donation
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: "01",
                title: "Register & Verify",
                desc: "Sign up as a Donor or Requester and verify your Indian mobile number via OTP.",
                icon: ShieldCheck,
              },
              {
                step: "02",
                title: "Request or Get Alerted",
                desc: "Post patient & hospital location. Eligible compatible donors nearby get real-time alerts.",
                icon: BellRing,
              },
              {
                step: "03",
                title: "Accept & Private Chat",
                desc: "When a donor accepts, a private Socket.io chat opens immediately to coordinate gate & timing.",
                icon: MessageSquare,
              },
              {
                step: "04",
                title: "Donate & Track Recovery",
                desc: "Requester confirms the completed donation. Donor history and next eligible date update automatically.",
                icon: HeartHandshake,
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div key={item.step} {...revealProps(idx * 0.06)} className="card-surface p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-2xl bg-crimson-50 dark:bg-crimson-950/50 text-crimson-600 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-extrabold text-crimson-600">{item.step}</span>
                  </div>
                  <h3 className="font-extrabold text-ink text-base mb-1.5">{item.title}</h3>
                  <p className="text-sm text-ink-muted leading-relaxed">{item.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Bento Features Showcase */}
      <section className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6">
        <motion.div {...revealProps()} className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-extrabold uppercase tracking-widest text-crimson-600">
            Platform Capabilities
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-ink mt-2">
            Designed for reliability when seconds count
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
          {[
            {
              span: "md:col-span-3",
              icon: Radio,
              title: "Smart Radius Escalation",
              desc: "Starts immediately at 5 km around the hospital, expands to 15 km after 10 minutes, and reaches 50 km after 30 minutes until fulfilled.",
            },
            {
              span: "md:col-span-3",
              icon: Sparkles,
              title: "AI-Assisted Donor Ranking",
              desc: "Deterministic server scoring combines distance, compatibility, eligibility, and responsiveness—paired with concise Gemini AI match explanations.",
            },
            {
              span: "md:col-span-2",
              icon: Clock,
              title: "Eligibility & Staleness Guard",
              desc: "Tracks 90/120-day recovery windows and reminds donors after 7 days so inactive profiles never clutter searches.",
            },
            {
              span: "md:col-span-2",
              icon: MessageSquare,
              title: "Real-Time Socket.io Chat",
              desc: "Live typing indicators, read receipts, online presence, block & report tools—opened only on accepted requests.",
            },
            {
              span: "md:col-span-2",
              icon: Lock,
              title: "Privacy-First Architecture",
              desc: "No public phone numbers, emails, or exact coordinates. Map views show approximate ~500m zones only.",
            },
          ].map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.div key={feat.title} {...revealProps(idx * 0.05)} className={`card-surface p-6 ${feat.span}`}>
                <div className="w-11 h-11 rounded-2xl bg-crimson-50 dark:bg-crimson-950/40 text-crimson-600 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-ink mb-2">{feat.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">{feat.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 7. AI Matching Showcase + Find Donors Teaser */}
      <section id="find-donors" className="py-16 sm:py-24 bg-surface-muted/40 border-y">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div {...revealProps()} className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-crimson-600">
              <Sparkles className="w-3.5 h-3.5" />
              Find Nearest Donors (Sample Illustration)
            </span>
            <h2 className="text-3xl font-extrabold text-ink">
              Transparent ranking with clear AI match reasons
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Logged-in users can search nearby donors by blood group and hospital location. Results appear in three clear tiers: AI Recommended Top 3, Other Available Donors, and Currently Unavailable Donors.
            </p>
            <p className="text-xs text-ink-muted bg-surface-card border rounded-xl p-3">
              <strong>Privacy note:</strong> Public visitors never see real donor names or locations. The preview on the right is an illustration using sample data.
            </p>
            <div className="pt-2">
              <Link
                to={user ? "/app/find-donors" : "/register"}
                className="focus-ring inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-crimson-600 text-white text-sm font-bold shadow-glow hover:bg-crimson-700 transition"
              >
                <Search className="w-4 h-4" />
                {user ? "Open Find Nearest Donors" : "Register to Search Real Donors"}
              </Link>
            </div>
          </motion.div>

          <motion.div {...revealProps(0.08)} className="lg:col-span-7 space-y-3">
            {SAMPLE_AI_MATCHES.map((item, idx) => {
              const selected = activeAiSample === idx;
              return (
                <button
                  key={item.rank}
                  type="button"
                  onClick={() => setActiveAiSample(idx)}
                  className={`w-full text-left card-surface p-5 transition-all ${
                    selected ? "border-crimson-500 shadow-glow" : "opacity-85 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 rounded-lg bg-crimson-600 text-white text-xs font-extrabold">
                        #{item.rank}
                      </span>
                      <div>
                        <p className="font-bold text-sm text-ink">{item.label}</p>
                        <p className="text-xs text-ink-muted">
                          {item.match} • {item.distance}
                        </p>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-crimson-50 dark:bg-crimson-950/50 text-crimson-700 dark:text-crimson-300 font-extrabold text-xs">
                      {item.bloodGroup}
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-ink bg-surface-muted/70 rounded-xl p-3 flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-crimson-600 shrink-0 mt-0.5" />
                    <span>{item.reason}</span>
                  </p>
                </button>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* 8. Emergency Guide: Interactive Blood Compatibility Explorer */}
      <section id="emergency-guide" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6">
        <motion.div {...revealProps()} className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-extrabold uppercase tracking-widest text-crimson-600">
            Emergency Guide
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-ink mt-2">
            Interactive Blood Group Compatibility Explorer
          </h2>
          <p className="text-sm text-ink-muted mt-2">
            Click any blood group below to see who it can receive from and who it can donate to.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 card-surface p-6 space-y-6">
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {BLOOD_GROUPS.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setSelectedGroup(bg)}
                  className={`focus-ring py-3 rounded-xl font-extrabold text-sm border transition ${
                    selectedGroup === bg
                      ? "bg-crimson-600 text-white border-crimson-600 shadow-glow"
                      : "bg-surface text-ink hover:border-crimson-400"
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl border bg-emerald-50/60 dark:bg-emerald-950/20">
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-2.5">
                  {selectedGroup} Can Receive From
                </p>
                <div className="flex flex-wrap gap-2">
                  {canReceiveFrom.map((g) => (
                    <span
                      key={g}
                      className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-extrabold"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl border bg-crimson-50/60 dark:bg-crimson-950/20">
                <p className="text-xs font-extrabold uppercase tracking-wider text-crimson-700 dark:text-crimson-300 mb-2.5">
                  {selectedGroup} Can Donate To
                </p>
                <div className="flex flex-wrap gap-2">
                  {canDonateTo.map((g) => (
                    <span
                      key={g}
                      className="px-3 py-1 rounded-lg bg-crimson-600 text-white text-xs font-extrabold"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 card-surface p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-ink flex items-center gap-2">
              <Users className="w-5 h-5 text-crimson-600" />
              Who Can Donate?
            </h3>
            <ul className="space-y-3 text-sm text-ink">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Age 18 to 65 years</strong> (computed automatically from DOB)
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Minimum weight 45 kg</strong> at registration
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Recovery gap:</strong> 90 days (male) or 120 days (female / other) since last donation
                </span>
              </li>
            </ul>
            <p className="text-xs text-ink-muted pt-3 border-t">{MEDICAL_DISCLAIMER}</p>
          </div>
        </div>
      </section>

      {/* 9. Trust & Privacy + FAQ */}
      <section id="about" className="py-16 sm:py-24 bg-surface-muted/40 border-y">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="card-surface p-7 sm:p-9 flex flex-col sm:flex-row items-start gap-5 border-emerald-200 dark:border-emerald-900/50">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
              <MapPin className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-ink">
                Privacy-First Coordination by Design
              </h2>
              <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                Your phone number, email address, and exact home pin are never exposed to the public or in donor search results. Only after a donor explicitly accepts an emergency request does a private chat open—and sharing a phone number inside chat is always the donor&apos;s personal choice.
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink text-center mb-6">
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.q} className="card-surface overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="w-full p-5 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-ink"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isOpen ? "rotate-180 text-crimson-600" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 text-sm text-ink-muted leading-relaxed border-t pt-3">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 10. Final CTA Band */}
      <section className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl bg-gradient-to-r from-crimson-600 to-crimson-800 text-white p-8 sm:p-12 flex flex-col lg:flex-row items-center justify-between gap-8 shadow-glow">
          <div className="max-w-xl space-y-2 text-center lg:text-left">
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Every verified donor makes an emergency less terrifying.
            </h2>
            <p className="text-crimson-100 text-sm sm:text-base">
              Register as a donor in under two minutes or post an urgent blood request immediately.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <Link
              to={requestBloodTarget}
              className="focus-ring px-6 py-3.5 rounded-2xl bg-white text-crimson-700 font-extrabold text-sm hover:bg-crimson-50 transition"
            >
              Request Blood
            </Link>
            <Link
              to={donorCtaTarget}
              className="focus-ring px-6 py-3.5 rounded-2xl border border-white/40 text-white font-extrabold text-sm hover:bg-white/10 transition"
            >
              Become a Donor
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-surface-card py-10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Logo />
            <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-ink-muted">
              <a href="#find-donors" className="hover:text-ink">
                Find Donors
              </a>
              <a href="#how-it-works" className="hover:text-ink">
                How It Works
              </a>
              <a href="#emergency-guide" className="hover:text-ink">
                Emergency Guide
              </a>
              <Link to="/login" className="hover:text-ink">
                Log in
              </Link>
              <Link to="/register" className="hover:text-ink">
                Register
              </Link>
            </div>
          </div>

          <div className="pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
            <p className="max-w-3xl text-center sm:text-left">{MEDICAL_DISCLAIMER}</p>
            <p className="font-bold text-ink shrink-0 flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-crimson-600" />
              Built by Gaurav Saha
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
