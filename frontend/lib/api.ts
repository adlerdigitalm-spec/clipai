import axios from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 0,
});

export interface UploadResponse {
  job_id: string;
  message: string;
}

export interface ClipTitles {
  tiktok: string;
  reels: string;
  shorts: string;
}

export interface Clip {
  id: string;
  clip_number: number;
  start_time: number;
  end_time: number;
  duration: number;
  description: string;
  titles: ClipTitles;
  hashtags: string[];
  publish_status: "pending" | "uploading" | "published" | "failed";
  published_url?: string;
  selected_platforms: ("tiktok" | "instagram" | "youtube")[];
}

export type JobStatus =
  | "uploaded"
  | "transcribing"
  | "analyzing"
  | "clipping"
  | "done"
  | "failed";

export interface Job {
  job_id: string;
  status: JobStatus;
  progress?: number;
  filename?: string;
  created_at?: string;
  clips?: Clip[];
  error?: string;
}

export interface PublishRequest {
  clip_id: string;
  platforms: ("tiktok" | "instagram" | "youtube")[];
  titles: ClipTitles;
  hashtags: string[];
}

export interface PublishResponse {
  clip_id: string;
  status: string;
  urls?: Record<string, string>;
}

export async function uploadVideo(
  file: File,
  onProgress: (pct: number) => void
): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post<UploadResponse>("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress(evt) {
      if (evt.total) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    },
  });

  return response.data;
}

export async function getJob(jobId: string): Promise<Job> {
  const response = await api.get<Job>(`/jobs/${jobId}`);
  return response.data;
}

export async function publishClip(
  jobId: string,
  payload: PublishRequest
): Promise<PublishResponse> {
  const response = await api.post<PublishResponse>(
    `/jobs/${jobId}/clips/${payload.clip_id}/publish`,
    payload
  );
  return response.data;
}

export async function publishAll(jobId: string): Promise<{ published: number }> {
  const response = await api.post<{ published: number }>(`/jobs/${jobId}/publish-all`);
  return response.data;
}
