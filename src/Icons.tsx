export type IconName =
  | "queue"
  | "library"
  | "settings"
  | "plus"
  | "upload"
  | "arrow"
  | "search"
  | "grid"
  | "list"
  | "download"
  | "trash"
  | "check"
  | "close"
  | "back"
  | "link"
  | "play"
  | "retry"
  | "sun"
  | "moon"
  | "system"
  | "file"
  | "shield"
  | "copy";
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="icon"
      style={{
        width: size,
        height: size,
        maskImage: `url(/icons/${name}.svg)`,
        WebkitMaskImage: `url(/icons/${name}.svg)`,
      }}
    />
  );
}
export function PlatformIcon({ platform }: { platform: string }) {
  return (
    <span className={`platform-icon ${platform}`} aria-hidden="true">
      {platform === "youtube" ? (
        <svg viewBox="0 0 24 24">
          <path
            d="M21 7.2c-.2-1-1-1.8-2-2C17.5 5 12 5 12 5s-5.5 0-7 .2c-1 .2-1.8 1-2 2C2.7 8.8 2.7 12 2.7 12s0 3.2.3 4.8c.2 1 1 1.8 2 2 1.5.2 7 .2 7 .2s5.5 0 7-.2c1-.2 1.8-1 2-2 .3-1.6.3-4.8.3-4.8s0-3.2-.3-4.8Z"
            fill="currentColor"
          />
          <path d="m10 8.5 6 3.5-6 3.5z" fill="var(--surface)" />
        </svg>
      ) : platform === "instagram" ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <rect x="4" y="4" width="16" height="16" rx="5" />
          <circle cx="12" cy="12" r="3.5" />
          <circle cx="17" cy="7" r=".8" fill="currentColor" stroke="none" />
        </svg>
      ) : platform === "tiktok" ? (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M14 3h3c.3 2.5 1.6 4 4 4.4v3a9 9 0 0 1-4-1.5v7a6 6 0 1 1-5-5.9v3.2a2.9 2.9 0 1 0 2 2.7z" />
        </svg>
      ) : (
        <Icon name={platform === "web" ? "link" : platform === "stream" ? "play" : "file"} />
      )}
    </span>
  );
}
