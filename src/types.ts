export type Platform = "youtube" | "instagram" | "tiktok" | "local" | "web" | "stream";
export type Status = "queued" | "processing" | "done" | "error" | "cancelled";
export interface Segment {
  start: number;
  end: number;
  text: string;
}
export interface Job {
  id: string;
  source: string;
  platform: Platform;
  title: string;
  description: string;
  thumbnail: string;
  duration: number;
  status: Status;
  stage: string;
  progress: number;
  error: string | null;
  media: string | null;
  segments: Segment[];
  created: number;
}
export type Format = "txt" | "md" | "pdf";
export const platformName: Record<Platform, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  local: "Arquivo local",
  web: "Página web",
  stream: "Vídeo direto",
};
export function time(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return s >= 3600
    ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
    : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
export function detectPlatform(source: string): Platform | null {
  try {
    const u = new URL(source);
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password) return null;
    for (const [domain, p] of [
      ["youtube.com", "youtube"],
      ["youtu.be", "youtube"],
      ["instagram.com", "instagram"],
      ["tiktok.com", "tiktok"],
    ] as const) {
      if (u.hostname === domain || u.hostname.endsWith(`.${domain}`)) return p;
    }
    return /\.(m3u8|mp4)$/i.test(u.pathname) ? "stream" : "web";
  } catch {
    return null;
  }
}
export function parseLinks(text: string) {
  return [
    ...new Set(
      text
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
}
export function transcript(job: Job) {
  return job.segments.map((s) => s.text.trim()).join(" ");
}
