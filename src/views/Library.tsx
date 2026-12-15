import { useState } from "react";
import { Icon, PlatformIcon } from "../Icons";
import { mediaUrl } from "../api";
import { time, platformName, type Job, type Format } from "../types";
export function Library({
  jobs,
  onOpen,
  onDelete,
  onExport,
}: {
  jobs: Job[];
  onOpen: (j: Job) => void;
  onDelete: (ids: string[]) => void;
  onExport: (jobs: Job[], f: Format) => void;
}) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("grid");
  const [selected, setSelected] = useState<string[]>([]);
  const [format, setFormat] = useState<Format>("txt");
  const [platform, setPlatform] = useState("all");
  const done = jobs
    .filter((j) => j.status === "done")
    .slice()
    .reverse();
  const visible = done.filter(
    (j) =>
      (platform === "all" || j.platform === platform) &&
      `${j.title} ${j.description} ${j.segments.map((s) => s.text).join(" ")}`
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
  );
  const picked = done.filter((j) => selected.includes(j.id));
  function toggle(id: string) {
    setSelected((v) =>
      v.includes(id) ? v.filter((i) => i !== id) : [...v, id],
    );
  }
  return (
    <div className="page">
      <header className="page-heading">
        <div>
          <h1>Biblioteca</h1>
          <p>
            {done.length} roteiro{done.length !== 1 ? "s" : ""} pronto
            {done.length !== 1 ? "s" : ""} para o próximo passo.
          </p>
        </div>
        <div className="view-toggle">
          <button
            className={view === "grid" ? "selected" : ""}
            aria-label="Visualização em grade"
            onClick={() => setView("grid")}
          >
            <Icon name="grid" />
          </button>
          <button
            className={view === "list" ? "selected" : ""}
            aria-label="Visualização em lista"
            onClick={() => setView("list")}
          >
            <Icon name="list" />
          </button>
        </div>
      </header>
      <div className="library-tools">
        <label className="search">
          <Icon name="search" />
          <input
            aria-label="Buscar vídeos"
            placeholder="Buscar título, descrição ou uma fala…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              className="icon-button"
              aria-label="Limpar busca"
              onClick={() => setQuery("")}
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </label>
        <select
          aria-label="Filtrar plataforma"
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
        >
          <option value="all">Todas as fontes</option>
          {Object.entries(platformName).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      {visible.length > 0 && (
        <div className="selection-bar">
          <label>
            <input
              type="checkbox"
              checked={visible.every((j) => selected.includes(j.id))}
              onChange={(e) =>
                setSelected(
                  e.target.checked
                    ? [...new Set([...selected, ...visible.map((j) => j.id)])]
                    : selected.filter(
                        (id) => !visible.some((j) => j.id === id),
                      ),
                )
              }
            />{" "}
            {picked.length
              ? `${picked.length} selecionado(s)`
              : "Selecionar todos"}
          </label>
          <div className="selection-actions">
            <select
              aria-label="Formato de exportação"
              value={format}
              onChange={(e) => setFormat(e.target.value as Format)}
            >
              <option value="txt">TXT</option>
              <option value="pdf">PDF</option>
              <option value="md">Markdown</option>
            </select>
            <button
              disabled={!picked.length}
              onClick={() => onExport(picked, format)}
            >
              <Icon name="download" size={17} /> Baixar
            </button>
            <button
              className="icon-button danger"
              aria-label="Excluir selecionados"
              disabled={!picked.length}
              onClick={() => onDelete(picked.map((j) => j.id))}
            >
              <Icon name="trash" size={18} />
            </button>
          </div>
        </div>
      )}
      {visible.length === 0 ? (
        <div className="empty">
          <span className="empty-glyph">
            <Icon name={query ? "search" : "library"} size={46} />
          </span>
          <h2>
            {query ? "Nenhum roteiro encontrado." : "Nenhum roteiro salvo"}
          </h2>
          <p>
            {query
              ? "Tente buscar outra palavra ou mudar a fonte."
              : "As transcrições concluídas aparecem aqui."}
          </p>
        </div>
      ) : (
        <div className={`library-${view}`}>
          {visible.map((j) => (
            <article
              className={`video-card ${selected.includes(j.id) ? "is-selected" : ""}`}
              key={j.id}
            >
              <div className={`card-cover ${j.platform}`}>
                <button
                  className="cover-open"
                  aria-label={`Abrir ${j.title}`}
                  onClick={() => onOpen(j)}
                >
                  {j.thumbnail ? (
                    <img src={mediaUrl(j.thumbnail)} alt="" />
                  ) : (
                    <div className="cover-placeholder">
                      <PlatformIcon platform={j.platform} />
                    </div>
                  )}
                  <span className="play">
                    <Icon name="play" size={22} />
                  </span>
                </button>
                <input
                  className="card-check"
                  type="checkbox"
                  aria-label={`Selecionar ${j.title}`}
                  checked={selected.includes(j.id)}
                  onChange={() => toggle(j.id)}
                />
                <span className="duration">{time(j.duration)}</span>
              </div>
              <button className="card-body" onClick={() => onOpen(j)}>
                <div className="card-platform">
                  <PlatformIcon platform={j.platform} />
                  <span>{platformName[j.platform]}</span>
                  <span className="card-date">
                    {new Date(j.created * 1000).toLocaleDateString("pt-BR", {
                      day: "2-digit",
                      month: "short",
                    })}
                  </span>
                </div>
                <h3>{j.title}</h3>
                <div className="card-foot">
                  <span>
                    <Icon name="file" size={14} /> Roteiro completo
                  </span>
                  <Icon name="arrow" size={16} />
                </div>
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
