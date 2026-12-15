import { useRef, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Icon, PlatformIcon } from "../Icons";
import { mediaUrl } from "../api";
import {
  time,
  platformName,
  transcript,
  type Job,
  type Format,
} from "../types";
export function Detail({
  job,
  onBack,
  onExport,
  onError,
}: {
  job: Job;
  onBack: () => void;
  onExport: (j: Job[], f: Format) => void;
  onError: (s: string) => void;
}) {
  const [format, setFormat] = useState<Format>("txt");
  const [position, setPosition] = useState(0);
  const [timestamps, setTimestamps] = useState(true);
  const [copied, setCopied] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(transcript(job));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      onError(String(e));
    }
  }
  return (
    <div className="page detail-page">
      <div className="detail-toolbar">
        <button className="text-button" onClick={onBack}>
          <Icon name="back" /> Biblioteca
        </button>
        <div className="export-controls">
          <select
            aria-label="Formato de download"
            value={format}
            onChange={(e) => setFormat(e.target.value as Format)}
          >
            <option value="txt">TXT</option>
            <option value="pdf">PDF</option>
            <option value="md">Markdown</option>
          </select>
          <button className="primary" onClick={() => onExport([job], format)}>
            <Icon name="download" size={18} /> Baixar roteiro
          </button>
        </div>
      </div>
      <div className="detail-heading">
        <span className="source-label">
          <PlatformIcon platform={job.platform} />
          {platformName[job.platform]} <span>· {time(job.duration)}</span>
        </span>
        <h1>{job.title}</h1>
      </div>
      <div className="detail-layout">
        <section className="video-panel">
          {job.media ? (
            <video
              controls
              preload="metadata"
              ref={video}
              src={mediaUrl(job.media)}
              onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
            />
          ) : (
            <div className="missing-media">
              <Icon name="file" size={32} />
              <h3>Vídeo removido do cache</h3>
              <p>
                Seu roteiro continua salvo. Acesse a fonte original para
                assistir.
              </p>
            </div>
          )}
          <div className="source-card">
            <h3>Fonte original</h3>
            {job.platform !== "local" ? (
              <button
                className="source-link"
                onClick={() =>
                  openUrl(job.source).catch((e) => onError(String(e)))
                }
              >
                {job.source}
                <Icon name="arrow" size={16} />
              </button>
            ) : (
              <p className="source-path">{job.source}</p>
            )}
            <h3>Descrição</h3>
            <p className="description">
              {job.description ||
                "Este vídeo não tem uma descrição disponível."}
            </p>
          </div>
        </section>
        <section className="transcript-panel">
          <div className="transcript-head">
            <h2>O roteiro</h2>
            <span>
              {transcript(job)
                .split(/\s+/)
                .filter(Boolean)
                .length.toLocaleString("pt-BR")}{" "}
              palavras
            </span>
            <button
              className="icon-button"
              onClick={copy}
              aria-label="Copiar roteiro"
            >
              <Icon name={copied ? "check" : "copy"} size={18} />
            </button>
          </div>
          <div className="transcript-options">
            <label>
              <input
                type="checkbox"
                checked={timestamps}
                onChange={(e) => setTimestamps(e.target.checked)}
              />{" "}
              Marcas de tempo
            </label>
            <span>Transcrição automática</span>
          </div>
          <div className="transcript-content">
            {job.segments.length ? (
              job.segments.map((s, i) => (
                <div
                  key={i}
                  className={`transcript-segment ${position >= s.start && position < s.end ? "current" : ""}`}
                >
                  {timestamps && (
                    <button
                      disabled={!job.media}
                      onClick={() => {
                        if (video.current) video.current.currentTime = s.start;
                      }}
                    >
                      {time(s.start)}
                    </button>
                  )}
                  <p>{s.text}</p>
                </div>
              ))
            ) : (
              <p className="muted">Nenhuma fala foi detectada neste vídeo.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
