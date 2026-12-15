import { useEffect, useState } from "react";
import { Icon, type IconName } from "../Icons";
import { api } from "../api";
import { Modal } from "../components/Modal";
export type Theme = "light" | "dark" | "system";
export function Settings({
  theme,
  onTheme,
  onError,
  onRefresh,
}: {
  theme: Theme;
  onTheme: (t: Theme) => void;
  onError: (s: string) => void;
  onRefresh: () => Promise<void>;
}) {
  const [size, setSize] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api
      .cacheSize()
      .then(setSize)
      .catch((e) => onError(String(e)));
  }, []);
  async function clear() {
    setBusy(true);
    try {
      await api.clearCache();
      setSize(await api.cacheSize());
      setConfirm(false);
      await onRefresh();
    } catch (e) {
      onError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page settings-page">
      <header className="page-heading">
        <div>
          <h1>Configurações</h1>
        </div>
      </header>
      <section className="settings-section">
        <div className="settings-title">
          <Icon name="sun" />
          <div>
            <h2>Aparência</h2>
          </div>
        </div>
        <div className="theme-options">
          {(
            [
              ["light", "Claro", "sun"],
              ["dark", "Escuro", "moon"],
              ["system", "Sistema", "system"],
            ] as [Theme, string, IconName][]
          ).map(([v, l, icon]) => (
            <button
              className={`theme-option ${v} ${theme === v ? "selected" : ""}`}
              key={v}
              onClick={() => onTheme(v)}
              aria-pressed={theme === v}
            >
              <div className="theme-preview">
                <i />
                <div>
                  <b />
                  <b />
                  <b />
                </div>
              </div>
              <span>
                <Icon name={icon} size={17} />
                {l}
                {theme === v && <Icon name="check" size={17} />}
              </span>
            </button>
          ))}
        </div>
      </section>
      <section className="settings-section">
        <div className="settings-title">
          <Icon name="library" />
          <div>
            <h2>Armazenamento</h2>
          </div>
        </div>
        <div className="storage">
          <div>
            <span className="storage-label">Cache</span>
            <h3>
              {size >= 1024 ** 3
                ? (size / 1024 ** 3).toFixed(2)
                : (size / 1024 ** 2).toFixed(1)}{" "}
              <span>{size >= 1024 ** 3 ? "GB" : "MB"}</span>
            </h3>
          </div>
          <button
            className="secondary"
            onClick={() => setConfirm(true)}
            disabled={!size}
          >
            <Icon name="trash" size={18} /> Limpar cache
          </button>
        </div>
        <p className="setting-note">
          As transcrições permanecem salvas. Os vídeos em cache deixam de estar
          disponíveis no player após a limpeza.
        </p>
      </section>
      <section className="privacy-card">
        <Icon name="shield" size={28} />
        <div>
          <h3>Transcrição local</h3>
          <p>O áudio é transcrito no Mac, sem envio a serviços de IA.</p>
          <span>
            Whisper Small · detecção automática de idioma · versão 1.1.0
          </span>
        </div>
      </section>
      {confirm && (
        <Modal title="Liberar espaço no Mac?" onClose={() => setConfirm(false)}>
          <p>
            Os vídeos e áudios temporários serão removidos. Seus roteiros
            continuam na biblioteca e disponíveis para exportação.
          </p>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setConfirm(false)}>
              Manter cache
            </button>
            <button className="primary" disabled={busy} onClick={clear}>
              {busy ? "Limpando…" : "Limpar cache"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
