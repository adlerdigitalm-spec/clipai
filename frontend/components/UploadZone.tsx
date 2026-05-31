"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  Upload,
  Film,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { cn, formatBytes } from "@/lib/utils";
import { uploadVideo } from "@/lib/api";

const ACCEPTED_TYPES = {
  "video/mp4": [".mp4"],
  "video/quicktime": [".mov"],
  "video/x-msvideo": [".avi"],
  "video/x-matroska": [".mkv"],
  "video/webm": [".webm"],
};

const MAX_SIZE = 10 * 1024 * 1024 * 1024; // 10 GB

type UploadState = "idle" | "selected" | "uploading" | "done" | "error";

export default function UploadZone() {
  const router = useRouter();
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const handleUpload = useCallback(async (file: File) => {
    setUploadState("uploading");
    setProgress(0);

    try {
      const result = await uploadVideo(file, (pct) => setProgress(pct));
      setUploadState("done");
      toast.success("Upload complete! Analyzing your video…");
      setTimeout(() => {
        router.push(`/jobs/${result.job_id}`);
      }, 800);
    } catch (err: unknown) {
      setUploadState("error");
      const message =
        err instanceof Error ? err.message : "Upload failed. Please try again.";
      setErrorMsg(message);
      toast.error(message);
    }
  }, [router]);

  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: { errors: { message: string }[] }[]) => {
      if (rejectedFiles.length > 0) {
        const firstError = rejectedFiles[0].errors[0];
        const msg =
          firstError.message.includes("file-too-large")
            ? "File exceeds 10 GB limit."
            : "Unsupported format. Please upload MP4, MOV, AVI, MKV, or WebM.";
        setErrorMsg(msg);
        setUploadState("error");
        toast.error(msg);
        return;
      }

      if (acceptedFiles.length > 0) {
        const file = acceptedFiles[0];
        setSelectedFile(file);
        setUploadState("selected");
        setErrorMsg("");
        handleUpload(file);
      }
    },
    [handleUpload]
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxFiles: 1,
    maxSize: MAX_SIZE,
    disabled: uploadState === "uploading" || uploadState === "done",
  });

  const isDisabled = uploadState === "uploading" || uploadState === "done";

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        {...getRootProps()}
        className={cn(
          "relative group cursor-pointer rounded-2xl border-2 border-dashed transition-all duration-300 outline-none",
          "flex flex-col items-center justify-center gap-4 p-12 min-h-[320px]",
          // idle
          uploadState === "idle" &&
            !isDragActive &&
            "border-violet-700/40 hover:border-violet-500/70 bg-violet-950/10 hover:bg-violet-950/20",
          // drag active
          isDragActive &&
            !isDragReject &&
            "border-violet-400/80 bg-violet-500/10 scale-[1.01] glow-violet",
          // drag reject
          isDragReject && "border-red-500/70 bg-red-500/5",
          // selected / uploading
          (uploadState === "selected" || uploadState === "uploading") &&
            "border-violet-500/60 bg-violet-950/20",
          // done
          uploadState === "done" && "border-green-500/50 bg-green-950/10",
          // error
          uploadState === "error" && "border-red-500/50 bg-red-950/10",
          // disabled
          isDisabled && "cursor-default"
        )}
      >
        <input {...getInputProps()} />

        {/* Icon */}
        <div
          className={cn(
            "flex items-center justify-center w-20 h-20 rounded-2xl transition-all duration-300",
            uploadState === "idle" &&
              "bg-violet-600/15 text-violet-400 group-hover:bg-violet-600/25 group-hover:text-violet-300",
            isDragActive && !isDragReject && "bg-violet-500/25 text-violet-300",
            isDragReject && "bg-red-500/15 text-red-400",
            (uploadState === "selected" || uploadState === "uploading") &&
              "bg-violet-600/20 text-violet-300",
            uploadState === "done" && "bg-green-500/15 text-green-400",
            uploadState === "error" && "bg-red-500/15 text-red-400"
          )}
        >
          {uploadState === "uploading" && (
            <Loader2 className="w-10 h-10 animate-spin" />
          )}
          {uploadState === "done" && <CheckCircle2 className="w-10 h-10" />}
          {uploadState === "error" && <AlertCircle className="w-10 h-10" />}
          {(uploadState === "idle" || uploadState === "selected") &&
            !isDragActive && <Film className="w-10 h-10" />}
          {isDragActive && !isDragReject && <Upload className="w-10 h-10" />}
          {isDragReject && <AlertCircle className="w-10 h-10" />}
        </div>

        {/* Text content */}
        <div className="text-center space-y-2">
          {uploadState === "idle" && !isDragActive && (
            <>
              <p className="text-lg font-semibold text-white">
                Drop your video here
              </p>
              <p className="text-sm text-zinc-400">
                or{" "}
                <span className="text-violet-400 underline underline-offset-2">
                  browse files
                </span>
              </p>
              <p className="text-xs text-zinc-500 pt-1">
                MP4, MOV, AVI, MKV, WebM — up to 10 GB
              </p>
            </>
          )}

          {isDragActive && !isDragReject && (
            <p className="text-lg font-semibold text-violet-300">
              Release to upload
            </p>
          )}

          {isDragReject && (
            <p className="text-lg font-semibold text-red-400">
              Unsupported file type
            </p>
          )}

          {uploadState === "uploading" && selectedFile && (
            <>
              <p className="text-sm font-medium text-white truncate max-w-[300px]">
                {selectedFile.name}
              </p>
              <p className="text-xs text-zinc-400">
                {formatBytes(selectedFile.size)}
              </p>
            </>
          )}

          {uploadState === "done" && (
            <p className="text-lg font-semibold text-green-400">
              Upload complete! Redirecting…
            </p>
          )}

          {uploadState === "error" && (
            <>
              <p className="text-base font-semibold text-red-400">
                Upload failed
              </p>
              {errorMsg && (
                <p className="text-sm text-red-400/70">{errorMsg}</p>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setUploadState("idle");
                  setSelectedFile(null);
                  setErrorMsg("");
                }}
                className="mt-2 text-xs text-violet-400 underline underline-offset-2 hover:text-violet-300 transition-colors"
              >
                Try again
              </button>
            </>
          )}
        </div>

        {/* File info badge */}
        {selectedFile &&
          uploadState !== "idle" &&
          uploadState !== "error" &&
          uploadState !== "done" && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-800/70 border border-zinc-700/50 text-xs text-zinc-300">
              <Film className="w-3 h-3 text-violet-400" />
              <span className="truncate max-w-[200px]">{selectedFile.name}</span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-400 shrink-0">
                {formatBytes(selectedFile.size)}
              </span>
            </div>
          )}
      </div>

      {/* Progress bar */}
      {uploadState === "uploading" && (
        <div className="mt-4 space-y-2 animate-fade-in">
          <div className="flex justify-between items-center text-xs text-zinc-400">
            <span>Uploading…</span>
            <span className="font-mono text-violet-400">{progress}%</span>
          </div>
          <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-600 to-violet-400 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
