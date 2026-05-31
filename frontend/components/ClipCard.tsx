"use client";

import { useState } from "react";
import {
  Clock,
  Hash,
  ExternalLink,
  Send,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Music2,
  Instagram,
  Youtube,
} from "lucide-react";
import { cn, formatTimestamp, formatDuration } from "@/lib/utils";
import type { Clip, ClipTitles } from "@/lib/api";

/* ------------------------------------------------------------------ */
/*  Platform icon helpers                                                */
/* ------------------------------------------------------------------ */

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden
    >
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.84 1.56V6.79a4.85 4.85 0 01-1.07-.1z" />
    </svg>
  );
}

type Platform = "tiktok" | "instagram" | "youtube";

interface PlatformConfig {
  label: string;
  icon: React.ElementType;
  activeClass: string;
  borderClass: string;
  textClass: string;
}

const PLATFORMS: Record<Platform, PlatformConfig> = {
  tiktok: {
    label: "TikTok",
    icon: TikTokIcon,
    activeClass: "bg-zinc-100 text-zinc-900",
    borderClass: "border-zinc-300/30 hover:border-zinc-300/60",
    textClass: "text-zinc-300",
  },
  instagram: {
    label: "Reels",
    icon: Instagram,
    activeClass: "bg-gradient-to-br from-pink-500 to-purple-600 text-white",
    borderClass: "border-pink-500/30 hover:border-pink-500/60",
    textClass: "text-pink-400",
  },
  youtube: {
    label: "Shorts",
    icon: Youtube,
    activeClass: "bg-red-600 text-white",
    borderClass: "border-red-500/30 hover:border-red-500/60",
    textClass: "text-red-400",
  },
};

const PLATFORM_KEYS: Platform[] = ["tiktok", "instagram", "youtube"];

/* ------------------------------------------------------------------ */
/*  Status badge                                                         */
/* ------------------------------------------------------------------ */

function StatusBadge({
  status,
  url,
}: {
  status: Clip["publish_status"];
  url?: string;
}) {
  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-800 border border-zinc-700/60 text-xs text-zinc-400 font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
        Pending
      </span>
    );
  }

  if (status === "uploading") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-900/40 border border-violet-600/40 text-xs text-violet-300 font-medium">
        <Loader2 className="w-3 h-3 animate-spin" />
        Publishing…
      </span>
    );
  }

  if (status === "published") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-900/40 border border-green-600/40 text-xs text-green-300 font-medium">
        <CheckCircle2 className="w-3 h-3" />
        Published
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-1 hover:text-green-200 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </span>
    );
  }

  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-900/30 border border-red-600/40 text-xs text-red-400 font-medium">
        <AlertCircle className="w-3 h-3" />
        Failed
      </span>
    );
  }

  return null;
}

/* ------------------------------------------------------------------ */
/*  Main component                                                       */
/* ------------------------------------------------------------------ */

interface ClipCardProps {
  clip: Clip;
  jobId: string;
  onPublish: (clipId: string, platforms: Platform[], titles: ClipTitles) => Promise<void>;
}

export default function ClipCard({ clip, onPublish }: ClipCardProps) {
  const [titles, setTitles] = useState<ClipTitles>({ ...clip.titles });
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<Platform>>(
    new Set(clip.selected_platforms as Platform[])
  );
  const [isPublishing, setIsPublishing] = useState(false);

  const togglePlatform = (platform: Platform) => {
    setSelectedPlatforms((prev) => {
      const next = new Set(prev);
      if (next.has(platform)) {
        next.delete(platform);
      } else {
        next.add(platform);
      }
      return next;
    });
  };

  const handlePublish = async () => {
    if (selectedPlatforms.size === 0) return;
    setIsPublishing(true);
    try {
      await onPublish(clip.id, Array.from(selectedPlatforms), titles);
    } finally {
      setIsPublishing(false);
    }
  };

  const titleFieldMap: { key: keyof ClipTitles; label: string; platform: Platform }[] = [
    { key: "tiktok", label: "TikTok title", platform: "tiktok" },
    { key: "reels", label: "Reels title", platform: "instagram" },
    { key: "shorts", label: "Shorts title", platform: "youtube" },
  ];

  return (
    <div className="group rounded-2xl border border-zinc-800 bg-zinc-900/60 hover:border-violet-700/40 hover:bg-zinc-900/80 transition-all duration-300 overflow-hidden animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-violet-600/20 text-violet-400 text-sm font-bold">
            #{clip.clip_number}
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-400">
            <Clock className="w-3.5 h-3.5 text-zinc-500" />
            <span className="font-mono text-xs text-zinc-300">
              {formatTimestamp(clip.start_time)} → {formatTimestamp(clip.end_time)}
            </span>
            <span className="text-zinc-600">·</span>
            <span className="text-xs text-violet-400 font-medium">
              {formatDuration(clip.duration)}
            </span>
          </div>
        </div>
        <StatusBadge status={clip.publish_status} url={clip.published_url} />
      </div>

      <div className="px-5 py-4 space-y-5">
        {/* Description */}
        <p className="text-sm text-zinc-300 leading-relaxed">{clip.description}</p>

        {/* Platform title fields */}
        <div className="space-y-2.5">
          {titleFieldMap.map(({ key, label, platform }) => {
            const cfg = PLATFORMS[platform];
            const Icon = cfg.icon;
            return (
              <div key={key} className="flex items-center gap-2.5">
                <div
                  className={cn(
                    "shrink-0 flex items-center justify-center w-6 h-6 rounded-md",
                    cfg.textClass,
                    "bg-zinc-800"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <input
                  type="text"
                  value={titles[key]}
                  onChange={(e) =>
                    setTitles((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  placeholder={label}
                  className={cn(
                    "flex-1 text-xs rounded-lg px-3 py-2 bg-zinc-800/80 border border-zinc-700/60",
                    "text-zinc-200 placeholder:text-zinc-600",
                    "focus:outline-none focus:ring-1 focus:ring-violet-500/50 focus:border-violet-500/50",
                    "transition-all duration-200"
                  )}
                />
              </div>
            );
          })}
        </div>

        {/* Hashtags */}
        {clip.hashtags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {clip.hashtags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700/50 text-xs text-zinc-400"
              >
                <Hash className="w-2.5 h-2.5 text-zinc-600" />
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Platform toggles + publish */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {/* Toggles */}
          <div className="flex items-center gap-2">
            {PLATFORM_KEYS.map((platform) => {
              const cfg = PLATFORMS[platform];
              const Icon = cfg.icon;
              const isOn = selectedPlatforms.has(platform);

              return (
                <button
                  key={platform}
                  type="button"
                  onClick={() => togglePlatform(platform)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all duration-200",
                    isOn
                      ? cn(cfg.activeClass, "border-transparent shadow-sm")
                      : cn(
                          "bg-zinc-800/60 text-zinc-500",
                          cfg.borderClass
                        )
                  )}
                  aria-pressed={isOn}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {cfg.label}
                </button>
              );
            })}
          </div>

          {/* Publish button */}
          <button
            type="button"
            onClick={handlePublish}
            disabled={
              selectedPlatforms.size === 0 ||
              isPublishing ||
              clip.publish_status === "uploading"
            }
            className={cn(
              "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200",
              "bg-violet-600 text-white hover:bg-violet-500 active:bg-violet-700",
              "disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-violet-600",
              "focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:ring-offset-2 focus:ring-offset-zinc-900"
            )}
          >
            {isPublishing || clip.publish_status === "uploading" ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Publishing…
              </>
            ) : clip.publish_status === "published" ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                Published
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                Publish Selected
              </>
            )}
          </button>
        </div>
      </div>

      {/* Music/audio strip for done state */}
      {clip.publish_status === "published" && (
        <div className="flex items-center gap-2 px-5 py-3 bg-green-950/20 border-t border-green-800/30 text-xs text-green-400">
          <Music2 className="w-3.5 h-3.5 shrink-0" />
          <span>
            Clip published to{" "}
            {Array.from(selectedPlatforms)
              .map((p) => PLATFORMS[p].label)
              .join(", ")}
          </span>
          {clip.published_url && (
            <a
              href={clip.published_url}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto flex items-center gap-1 hover:text-green-300 transition-colors"
            >
              View <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
