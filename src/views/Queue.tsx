import { useState } from "react";
import { Icon, PlatformIcon } from "../Icons";
import { api, native } from "../api";
import {
  detectPlatform,
  parseLinks,
  platformName,
  time,
  type Job,
} from "../types";
export function Queue({
  jobs,
  onRefresh,
  onError,
  onOpen,
}: {
  jobs: Job[];
  onRefresh: () => Promise<void>;
  onError: (s: string) => void;
  onOpen: (j: Job) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("all");
  const links = parseLinks(text);
  const invalid = links.filter((l) => !detectPlatform(l));
  const active = jobs.filter((j) =>
    ["queued", "processing"].includes(j.status),
  );
  async function add(sources: string[]) {
    if (!native) {
      onError(
        "Abra o aplicativo instalado para importar e transcrever vídeos.",
      );
      return;
    }
    setBusy(true);
    try {
      await api.add(sources);
      setText("");
      await onRefresh();
    } catch (e) {
      onError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function pick() {
    try {
      const files = await api.pick();
      if (files) await add(typeof files === "string" ? [files] : files);
    } catch (e) {
      onError(String(e));
    }
  }
  const visible = jobs
    .filter(
      (j) =>
        filter === "all" ||
        (filter === "active"
          ? ["queued", "processing"].includes(j.status)
          : j.status === filter),
    )
    .slice()
    .reverse();
  return (
    <div className="page queue-page">
      <header className="page-heading">
        <div>
          <h1>Transcrever</h1>
          <p>Links ou arquivos. Um ou vários.</p>
        </div>
      </header>
      <section className="composer">
        <div className="composer-top">
          <span className="section-label">
            <Icon name="link" /> Cole seus links
          </span>
          <div className="supported">
            <PlatformIcon platform="youtube" />
            <PlatformIcon platform="instagram" />
            <PlatformIcon platform="tiktok" />
          </div>
        </div>
        <textarea
          aria-label="Links dos vídeos"
          placeholder={"Cole links de vídeos ou páginas com vídeo."}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.metaKey &&
              e.key === "Enter" &&
              links.length &&
              !invalid.length &&
              !busy
            )
              void add(links);
          }}
        />
        {links.length > 0 && (
          <div className="link-chips">
            {links.slice(0, 8).map((l) => (
              <span key={l} className={!detectPlatform(l) ? "invalid" : ""}>
                {detectPlatform(l) && (
                  <PlatformIcon platform={detectPlatform(l)!} />
                )}
                <span>{l}</span>
              </span>
            ))}
            {links.length > 8 && <span>+{links.length - 8}</span>}
          </div>
        )}
        {invalid.length > 0 && (
          <p className="field-error">
            {invalid.length} link(s) inválido(s). Use um endereço HTTP ou HTTPS.
          </p>
        )}
        <div className="composer-bottom">
          <button className="text-button" onClick={pick} disabled={busy}>
            <Icon name="upload" /> Importar arquivos{" "}
            <span className="muted">do Mac</span>
          </button>
          <button
            className="primary"
            onClick={() => add(links)}
            disabled={!links.length || !!invalid.length || busy}
          >
            {busy
              ? "Adicionando…"
              : `Transcrever${links.length > 1 ? ` ${links.length} vídeos` : ""}`}
            <Icon name="arrow" />
          </button>
        </div>
      </section>
      <div className="queue-heading">
        <div className="tabs">
          {[
            ["all", "Todos"],
            ["active", "Em andamento"],
            ["done", "Concluídos"],
            ["error", "Atenção"],
          ].map(([v, l]) => (
            <button
              key={v}
              className={filter === v ? "selected" : ""}
              onClick={() => setFilter(v)}
            >
              {l}
              {v === "active" && active.length > 0 && (
                <span className="count">{active.length}</span>
              )}
            </button>
          ))}
        </div>
        <span className="muted">
          {jobs.length} vídeo{jobs.length !== 1 ? "s" : ""}
        </span>
      </div>
      {visible.length === 0 ? (
        <div className="empty">
          <h2>
            {jobs.length ? "Nenhum vídeo neste filtro" : "Sua fila está vazia"}
          </h2>
          <p>{jobs.length ? "" : "Cole links acima ou importe arquivos."}</p>
        </div>
      ) : (
        <div className="job-list">
          {visible.map((j, i) => (
            <article
              className={`job-row ${j.platform}`}
              key={j.id}
              style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
            >
              <PlatformIcon platform={j.platform} />
              <div className="job-info">
                <button
                  className="title-button"
                  disabled={j.status !== "done"}
                  onClick={() => onOpen(j)}
                >
                  {j.title}
                </button>
                <div className="job-meta">
                  <span>{platformName[j.platform]}</span>
                  <span>·</span>
                  <span>
                    {j.duration
                      ? time(j.duration)
                      : j.status === "queued"
                        ? "Aguardando sua vez"
                        : "Buscando informações"}
                  </span>
                </div>
                {j.error && (
                  <details className="job-error">
                    <summary>
                      {j.status === "cancelled"
                        ? "Transcrição cancelada"
                        : "Não foi possível concluir. Ver motivo"}
                    </summary>
                    <p>{j.error}</p>
                  </details>
                )}
              </div>
              <div className="job-progress">
                <div>
                  <span className={`status ${j.status}`}>
                    {j.status === "done" && <Icon name="check" size={13} />}{" "}
                    {j.stage}
                  </span>
                  {j.status === "processing" && (
                    <b>{Math.floor(j.progress)}%</b>
                  )}
                </div>
                {["processing", "queued"].includes(j.status) && (
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-label={`Progresso de ${j.title}`}
                    aria-valuenow={Math.round(j.progress)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span style={{ transform: `scaleX(${Math.max(1, j.progress)/100})` }} />
                  </div>
                )}
              </div>
              <div className="row-actions">
                {["error", "cancelled"].includes(j.status) ? (
                  <button
                    className="icon-button"
                    aria-label={`Tentar novamente: ${j.title}`}
                    onClick={() =>
                      api
                        .retry(j.id)
                        .then(onRefresh)
                        .catch((e) => onError(String(e)))
                    }
                  >
                    <Icon name="retry" />
                  </button>
                ) : j.status === "done" ? (
                  <button
                    className="icon-button"
                    aria-label={`Abrir: ${j.title}`}
                    onClick={() => onOpen(j)}
                  >
                    <Icon name="arrow" />
                  </button>
                ) : (
                  <button
                    className="icon-button"
                    aria-label={`Cancelar: ${j.title}`}
                    onClick={() =>
                      api
                        .cancel(j.id)
                        .then(onRefresh)
                        .catch((e) => onError(String(e)))
                    }
                  >
                    <Icon name="close" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
