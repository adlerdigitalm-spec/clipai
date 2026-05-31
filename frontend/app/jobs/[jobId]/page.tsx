"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  Sparkles,
  ArrowLeft,
  Send,
  Loader2,
  AlertTriangle,
  RefreshCcw,
  Film,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getJob, publishClip, publishAll } from "@/lib/api";
import type { Job, Clip, ClipTitles } from "@/lib/api";
import StatusTimeline from "@/components/StatusTimeline";
import ClipCard from "@/components/ClipCard";

const POLL_INTERVAL = 3000;

const STATUS_MESSAGES: Record<string, string> = {
  uploaded: "Your video is queued for processing…",
  transcribing: "Transcribing audio to text…",
  analyzing: "AI is analyzing highlights…",
  clipping: "Cutting clips and generating titles…",
  done: "All done! Here are your clips.",
  failed: "Something went wrong processing your video.",
};

export default function JobPage() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.jobId as string;

  const [job, setJob] = useState<Job | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isPublishingAll, setIsPublishingAll] = useState(false);

  const fetchJob = useCallback(async () => {
    try {
      const data = await getJob(jobId);
      setJob(data);
      setFetchError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch job status.";
      setFetchError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [jobId]);

  /* Initial fetch + polling */
  useEffect(() => {
    fetchJob();

    const interval = setInterval(() => {
      if (job?.status === "done" || job?.status === "failed") return;
      fetchJob();
    }, POLL_INTERVAL);

    return () => clearInterval(interval);
  }, [fetchJob, job?.status]);

  /* Stop polling once terminal state is reached */
  useEffect(() => {
    if (job?.status === "done") {
      toast.success("Clips ready!");
    }
    if (job?.status === "failed") {
      toast.error(job.error ?? "Processing failed.");
    }
  }, [job?.status, job?.error]);

  /* Publish single clip */
  const handlePublishClip = useCallback(
    async (clipId: string, platforms: ("tiktok" | "instagram" | "youtube")[], titles: ClipTitles) => {
      const clip = job?.clips?.find((c) => c.id === clipId);
      try {
        await publishClip(jobId, {
          clip_id: clipId,
          platforms,
          titles,
          hashtags: clip?.hashtags ?? [],
        });

        setJob((prev) => {
          if (!prev?.clips) return prev;
          return {
            ...prev,
            clips: prev.clips.map((c) =>
              c.id === clipId
                ? { ...c, publish_status: "published" as Clip["publish_status"] }
                : c
            ),
          };
        });

        toast.success("Clip published successfully!");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to publish clip.";
        toast.error(msg);
        throw err;
      }
    },
    [jobId, job]
  );

  /* Publish all clips */
  const handlePublishAll = useCallback(async () => {
    setIsPublishingAll(true);
    try {
      const result = await publishAll(jobId);
      toast.success(`Published ${result.published} clips!`);
      await fetchJob();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to publish all clips.";
      toast.error(msg);
    } finally {
      setIsPublishingAll(false);
    }
  }, [jobId, fetchJob]);

  /* ---------------------------------------------------------------- */
  /*  Render helpers                                                    */
  /* ---------------------------------------------------------------- */

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-10 h-10 text-violet-400 animate-spin" />
        <p className="text-zinc-400 text-sm">Loading job…</p>
      </div>
    );
  }

  if (fetchError && !job) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-6 text-center">
        <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-red-500/10 text-red-400">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white mb-2">Could not load job</h2>
          <p className="text-sm text-zinc-400 max-w-sm">{fetchError}</p>
        </div>
        <button
          type="button"
          onClick={fetchJob}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-300 hover:bg-zinc-700 transition-all"
        >
          <RefreshCcw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  if (!job) return null;

  const clips = job.clips ?? [];
  const isDone = job.status === "done";
  const isFailed = job.status === "failed";

  return (
    <main className="min-h-screen px-4 md:px-6 py-6 max-w-4xl mx-auto">
      {/* Background glow */}
      <div
        className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] rounded-full bg-violet-600/8 blur-[100px] z-0"
        aria-hidden
      />

      <div className="relative z-10 space-y-8">
        {/* Top nav */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            New upload
          </button>

          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-violet-600">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-sm font-semibold text-white">ClipAI</span>
          </div>
        </div>

        {/* Header */}
        <div className="space-y-1.5">
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            {isDone ? "Your clips are ready" : "Processing your video"}
          </h1>
          <p className="text-sm text-zinc-400">
            {STATUS_MESSAGES[job.status] ?? "Processing…"}
          </p>
          {job.filename && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-800/70 border border-zinc-700/50 text-xs text-zinc-400 mt-2">
              <Film className="w-3 h-3 text-violet-400" />
              {job.filename}
            </div>
          )}
        </div>

        {/* Status timeline */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 px-6 pt-6 pb-2">
          <StatusTimeline status={job.status} />
        </div>

        {/* Failed state */}
        {isFailed && (
          <div className="rounded-2xl border border-red-500/30 bg-red-950/20 p-6 flex items-start gap-4">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-red-300 mb-1">
                Processing failed
              </h3>
              <p className="text-sm text-red-400/70">
                {job.error ?? "An unknown error occurred. Please try uploading again."}
              </p>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-900/40 border border-red-700/50 text-xs text-red-300 hover:bg-red-900/60 transition-all"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Upload a different video
              </button>
            </div>
          </div>
        )}

        {/* Processing placeholder */}
        {!isDone && !isFailed && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 text-center">
              <div className="flex justify-center mb-4">
                <div className="relative flex items-center justify-center w-16 h-16 rounded-2xl bg-violet-600/10">
                  <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
                  <span className="absolute inset-0 rounded-2xl bg-violet-500/10 animate-pulse" />
                </div>
              </div>
              <p className="text-sm text-zinc-400">
                This usually takes 2–5 minutes depending on video length.
                <br />
                You can leave this tab open — we&rsquo;ll update automatically.
              </p>
            </div>

            {/* Skeleton clip cards */}
            <div className="grid gap-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/30 overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-zinc-800 animate-pulse" />
                      <div className="w-40 h-4 rounded bg-zinc-800 animate-pulse" />
                    </div>
                    <div className="w-20 h-6 rounded-full bg-zinc-800 animate-pulse" />
                  </div>
                  <div className="px-5 py-4 space-y-3">
                    <div className="w-full h-3 rounded bg-zinc-800 animate-pulse" />
                    <div className="w-3/4 h-3 rounded bg-zinc-800 animate-pulse" />
                    <div className="w-1/2 h-3 rounded bg-zinc-800 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Done: publish all + clips grid */}
        {isDone && clips.length > 0 && (
          <div className="space-y-6">
            {/* Publish all bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl border border-violet-700/30 bg-violet-950/20">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {clips.length} clip{clips.length !== 1 ? "s" : ""} found
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Review titles and hashtags, then publish to all connected platforms.
                </p>
              </div>
              <button
                type="button"
                onClick={handlePublishAll}
                disabled={isPublishingAll}
                className={cn(
                  "inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold",
                  "bg-violet-600 text-white hover:bg-violet-500 active:bg-violet-700",
                  "disabled:opacity-50 disabled:cursor-not-allowed",
                  "focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:ring-offset-2 focus:ring-offset-zinc-900",
                  "transition-all duration-200 shrink-0"
                )}
              >
                {isPublishingAll ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Publishing all…
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Publish All
                  </>
                )}
              </button>
            </div>

            {/* Clip cards */}
            <div className="grid gap-4">
              {clips.map((clip) => (
                <ClipCard
                  key={clip.id}
                  clip={clip}
                  jobId={jobId}
                  onPublish={handlePublishClip}
                />
              ))}
            </div>
          </div>
        )}

        {/* Done but no clips */}
        {isDone && clips.length === 0 && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-10 text-center">
            <p className="text-zinc-400 text-sm">
              No highlight clips were found for this video. Try uploading a longer or
              more dynamic recording.
            </p>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold hover:bg-violet-500 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              Try another video
            </button>
          </div>
        )}

        {/* Job ID footer */}
        <p className="text-center text-xs text-zinc-700 pb-4">
          Job ID: <span className="font-mono">{jobId}</span>
        </p>
      </div>
    </main>
  );
}
