"use client";

import { Sparkles, Zap, TrendingUp, Users, ArrowRight } from "lucide-react";
import UploadZone from "@/components/UploadZone";

const FEATURES = [
  {
    icon: Zap,
    title: "AI-Powered Extraction",
    description:
      "Our model scans every second of your content and scores moments by energy, speech, and engagement signals.",
  },
  {
    icon: TrendingUp,
    title: "Platform-Optimized",
    description:
      "Auto-generates captions, hashtags, and titles tuned for TikTok, Instagram Reels, and YouTube Shorts algorithms.",
  },
  {
    icon: Users,
    title: "One-Click Publish",
    description:
      "Connect your accounts once. Publish clips to all platforms simultaneously without leaving the dashboard.",
  },
];

const STATS = [
  { value: "10x", label: "faster than manual editing" },
  { value: "3 min", label: "average processing time" },
  { value: "95%", label: "highlight accuracy" },
];

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      {/* Background grid */}
      <div
        className="pointer-events-none absolute inset-0 bg-grid-pattern bg-grid opacity-100"
        aria-hidden
      />

      {/* Radial glow behind headline */}
      <div
        className="pointer-events-none absolute inset-0 flex items-start justify-center pt-32"
        aria-hidden
      >
        <div className="h-[500px] w-[800px] rounded-full bg-violet-600/10 blur-[120px]" />
      </div>

      {/* Nav */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-violet-600">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white">ClipAI</span>
        </div>

        <nav className="hidden md:flex items-center gap-8">
          <a
            href="#features"
            className="text-sm text-zinc-400 hover:text-white transition-colors"
          >
            Features
          </a>
          <a
            href="#pricing"
            className="text-sm text-zinc-400 hover:text-white transition-colors"
          >
            Pricing
          </a>
          <a
            href="#docs"
            className="text-sm text-zinc-400 hover:text-white transition-colors"
          >
            Docs
          </a>
        </nav>

        <a
          href="/login"
          className="hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-800 border border-zinc-700/60 text-sm text-zinc-300 hover:bg-zinc-700 hover:text-white transition-all duration-200"
        >
          Sign in
          <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </header>

      {/* Hero */}
      <section className="relative z-10 flex flex-col items-center text-center px-6 pt-20 pb-16 max-w-5xl mx-auto">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-8 rounded-full border border-violet-500/30 bg-violet-500/10 text-xs font-medium text-violet-300">
          <Sparkles className="w-3 h-3" />
          Now with multi-platform publishing
        </div>

        {/* Headline */}
        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.08] mb-6">
          <span className="text-white">Turn your stream into</span>
          <br />
          <span className="text-gradient">viral clips. Automatically.</span>
        </h1>

        {/* Subtext */}
        <p className="max-w-2xl text-lg md:text-xl text-zinc-400 leading-relaxed mb-4">
          ClipAI watches your streams, podcasts, and vlogs — then cuts the best
          moments into short-form clips ready for TikTok, Instagram Reels, and
          YouTube Shorts. No timeline scrubbing. No manual editing.
        </p>
        <p className="text-base text-zinc-500 mb-12">
          Just upload. The AI does the rest.
        </p>

        {/* Stats row */}
        <div className="flex flex-wrap justify-center gap-8 mb-14">
          {STATS.map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="text-3xl font-bold text-white">{stat.value}</p>
              <p className="text-sm text-zinc-500 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Upload zone */}
        <div className="w-full">
          <UploadZone />
        </div>

        <p className="mt-4 text-xs text-zinc-600">
          Supports MP4, MOV, AVI, MKV, WebM &mdash; up to 10 GB per file. No account required to try.
        </p>
      </section>

      {/* Features */}
      <section
        id="features"
        className="relative z-10 max-w-5xl mx-auto px-6 py-20"
      >
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-3">
            Everything you need to go viral
          </h2>
          <p className="text-zinc-400 text-base max-w-xl mx-auto">
            From raw footage to published clip in minutes — with zero manual
            work required.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="group rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 hover:border-violet-700/50 hover:bg-violet-950/10 transition-all duration-300"
              >
                <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-violet-600/15 text-violet-400 mb-5 group-hover:bg-violet-600/25 group-hover:text-violet-300 transition-all duration-300">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-base font-semibold text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 py-16">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 md:p-12">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-8 text-center">
            How it works
          </h2>
          <ol className="space-y-6">
            {[
              {
                step: "01",
                title: "Upload your video",
                desc: "Drag and drop any stream recording, podcast, or vlog. We accept all major video formats up to 10 GB.",
              },
              {
                step: "02",
                title: "AI finds your highlights",
                desc: "Our model transcribes speech, detects hype moments, viewer engagement cues, and quotable one-liners.",
              },
              {
                step: "03",
                title: "Review and customize",
                desc: "Browse the suggested clips, edit platform-specific titles, toggle hashtags, and choose where to publish.",
              },
              {
                step: "04",
                title: "Publish everywhere at once",
                desc: "Hit Publish and ClipAI pushes clips to TikTok, Instagram Reels, and YouTube Shorts simultaneously.",
              },
            ].map((item) => (
              <li key={item.step} className="flex gap-5">
                <span className="shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-violet-600/20 text-violet-400 text-sm font-bold font-mono">
                  {item.step}
                </span>
                <div>
                  <h3 className="text-base font-semibold text-white mb-1">
                    {item.title}
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-zinc-800/60 px-6 py-8 mt-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-6 h-6 rounded-md bg-violet-600">
              <Sparkles className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm font-semibold text-white">ClipAI</span>
          </div>
          <p className="text-xs text-zinc-600">
            &copy; {new Date().getFullYear()} ClipAI. Built for creators.
          </p>
          <div className="flex items-center gap-6">
            {["Privacy", "Terms", "Contact"].map((link) => (
              <a
                key={link}
                href={`/${link.toLowerCase()}`}
                className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                {link}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </main>
  );
}
