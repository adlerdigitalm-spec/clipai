"use client";

import { Check, Upload, FileText, Brain, Scissors, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { JobStatus } from "@/lib/api";

interface Step {
  key: JobStatus;
  label: string;
  icon: React.ElementType;
}

const STEPS: Step[] = [
  { key: "uploaded", label: "Uploaded", icon: Upload },
  { key: "transcribing", label: "Transcribing", icon: FileText },
  { key: "analyzing", label: "Analyzing", icon: Brain },
  { key: "clipping", label: "Clipping", icon: Scissors },
  { key: "done", label: "Done", icon: Star },
];

const STATUS_ORDER: Record<JobStatus, number> = {
  uploaded: 0,
  transcribing: 1,
  analyzing: 2,
  clipping: 3,
  done: 4,
  failed: -1,
};

interface StatusTimelineProps {
  status: JobStatus;
}

export default function StatusTimeline({ status }: StatusTimelineProps) {
  const currentIndex = STATUS_ORDER[status] ?? -1;

  // Width of the progress fill as a percentage across the connector zone
  const progressPct =
    currentIndex <= 0
      ? 0
      : Math.min((currentIndex / (STEPS.length - 1)) * 100, 100);

  return (
    <div className="w-full pb-6">
      {/* Wrapper: positions circles + connector lines */}
      <div className="relative flex items-start justify-between">

        {/* Static background connector */}
        <div
          className="absolute top-5 left-0 right-0 h-px bg-zinc-800 -translate-y-px"
          aria-hidden
        />

        {/* Animated progress fill */}
        <div
          className="absolute top-5 left-0 h-px bg-gradient-to-r from-violet-600 to-violet-400 -translate-y-px transition-all duration-700 ease-in-out"
          style={{ width: `${progressPct}%` }}
          aria-hidden
        />

        {/* Steps */}
        {STEPS.map((step, idx) => {
          const isCompleted = idx < currentIndex;
          const isActive = idx === currentIndex;
          const isPending = idx > currentIndex;
          const Icon = step.icon;

          return (
            <div
              key={step.key}
              className="relative z-10 flex flex-col items-center gap-2.5"
            >
              {/* Circle */}
              <div
                className={cn(
                  "relative flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-500",
                  isCompleted && "border-violet-500 bg-violet-600 text-white",
                  isActive &&
                    "border-violet-400 bg-violet-600/20 text-violet-300 animate-pulse-glow",
                  isPending && "border-zinc-700 bg-zinc-900 text-zinc-600"
                )}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4 stroke-[3]" />
                ) : (
                  <Icon className={cn("w-4 h-4", isActive && "animate-pulse")} />
                )}

                {/* Active ring ping */}
                {isActive && (
                  <span
                    className="absolute inset-0 rounded-full bg-violet-500/20 animate-ping"
                    aria-hidden
                  />
                )}
              </div>

              {/* Label */}
              <span
                className={cn(
                  "text-xs font-medium transition-colors duration-300 text-center whitespace-nowrap",
                  isCompleted && "text-violet-300",
                  isActive && "text-violet-200",
                  isPending && "text-zinc-600"
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
