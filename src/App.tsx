import { useCallback, useEffect, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { Icon } from "./Icons";
import { api, native } from "./api";
import { Queue } from "./views/Queue";
import { Library } from "./views/Library";
import { Detail } from "./views/Detail";
import { Settings, type Theme } from "./views/Settings";
import { Modal } from "./components/Modal";
import { exportJobs } from "./export";
import type { Job, Format } from "./types";
export default function App() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [page, setPage] = useState("queue");
  const [detail, setDetail] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(
    (localStorage.getItem("theme") as Theme) || "system",
  );
  const [toast, setToast] = useState("");
  const [deleting, setDeleting] = useState<string[] | null>(null);
  const [exporting, setExporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const refresh = useCallback(async () => {
    setJobs(await api.list());
  }, []);
  const notify = useCallback((s: string) => setToast(s), []);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const list = await api.list();
        if (alive) setJobs(list);
      } catch (e) {
        if (alive) setToast(String(e));
      }
      if (alive) timer = setTimeout(poll, 900);
    };
    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    const m = matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      (document.documentElement.dataset.theme =
        theme === "system" ? (m.matches ? "dark" : "light") : theme);
    apply();
    m.addEventListener("change", apply);
    localStorage.setItem("theme", theme);
    return () => m.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 8000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (!native) return;
    let dispose: (() => void) | undefined;
    let stopped = false;
    getCurrentWebview()
      .onDragDropEvent(async (e) => {
        if (e.payload.type === "over" || e.payload.type === "enter")
          setDragging(true);
        else setDragging(false);
        if (e.payload.type === "drop") {
          try {
            await api.add(e.payload.paths);
            setPage("queue");
            setDetail(null);
            await refresh();
          } catch (error) {
            notify(String(error));
          }
        }
      })
      .then((fn) => {
        if (stopped) fn();
        else dispose = fn;
      });
    return () => {
      stopped = true;
      dispose?.();
    };
  }, [refresh, notify]);
  async function download(list: Job[], format: Format) {
    setExporting(true);
    try {
      const count = await exportJobs(list, format);
      if (count)
        notify(`${count} roteiro(s) salvo(s) em ${format.toUpperCase()}.`);
    } catch (e) {
      notify(`Falha ao exportar: ${String(e)}`);
    } finally {
      setExporting(false);
    }
  }
  async function remove() {
    if (!deleting) return;
    try {
      await api.delete(deleting);
      setDeleting(null);
      await refresh();
      notify("Roteiros removidos da biblioteca.");
    } catch (e) {
      notify(String(e));
    }
  }
  const active = jobs.filter((j) =>
    ["queued", "processing"].includes(j.status),
  ).length;
  const done = jobs.filter((j) => j.status === "done").length;
  const selected = jobs.find((j) => j.id === detail);
  function navigate(p: string) {
    setDetail(null);
    setPage(p);
  }
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="window-drag" data-tauri-drag-region />
        <div className="brand">
          <img className="wordmark" src="/brand/wordmark.svg" alt="Skeeter" />
        </div>
        <nav>
          <button
            className={page === "queue" && !detail ? "active" : ""}
            onClick={() => navigate("queue")}
          >
            <Icon name="queue" />
            Transcrever
            {active > 0 && <span className="nav-count">{active}</span>}
          </button>
          <button
            className={page === "library" || detail ? "active" : ""}
            onClick={() => navigate("library")}
          >
            <Icon name="library" />
            Biblioteca<span className="nav-count subtle">{done}</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="engine-status">
            <span className={active ? "working" : ""} />
            <div>
              {active ? "Transcrevendo" : "Pronto"}
              <small>No seu Mac</small>
            </div>
          </div>
          <button
            className={page === "settings" ? "active" : ""}
            onClick={() => navigate("settings")}
          >
            <Icon name="settings" />
            Configurações
          </button>
          <div className="sidebar-version">
            SKEETER <span>1.1</span>
          </div>
        </div>
      </aside>
      <main>
        <div className="topbar" data-tauri-drag-region>
          <span>Vídeo → texto</span>
          <span className="topbar-right">
            <span className="online-dot" /> Local
          </span>
        </div>
        {selected ? (
          <Detail
            job={selected}
            onBack={() => navigate("library")}
            onExport={download}
            onError={notify}
          />
        ) : page === "queue" ? (
          <Queue
            jobs={jobs}
            onRefresh={refresh}
            onError={notify}
            onOpen={(j) => setDetail(j.id)}
          />
        ) : page === "library" ? (
          <Library
            jobs={jobs}
            onOpen={(j) => setDetail(j.id)}
            onDelete={setDeleting}
            onExport={download}
          />
        ) : (
          <Settings
            theme={theme}
            onTheme={setTheme}
            onError={notify}
            onRefresh={refresh}
          />
        )}
      </main>
      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button
            aria-label="Fechar aviso"
            className="icon-button"
            onClick={() => setToast("")}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      {exporting && (
        <div className="exporting" role="status">
          <div className="spinner" /> Preparando seus arquivos…
        </div>
      )}
      {dragging && (
        <div className="drop-overlay">
          <Icon name="upload" size={56} />
          <h2>Solte os vídeos aqui.</h2>
          <p>Adicionar à fila</p>
        </div>
      )}
      {deleting && (
        <Modal
          title={`Excluir ${deleting.length} roteiro(s)?`}
          onClose={() => setDeleting(null)}
        >
          <p>
            Os itens sairão da biblioteca e seus vídeos em cache serão
            removidos. Os arquivos originais do seu Mac não serão alterados.
          </p>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </button>
            <button className="primary" onClick={remove}>
              Excluir roteiros
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
