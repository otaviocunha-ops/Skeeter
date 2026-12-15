import { invoke, convertFileSrc, isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { Job } from "./types";
export const native = isTauri();
export const api = {
  list: () => (native ? invoke<Job[]>("list_jobs") : Promise.resolve([])),
  add: (sources: string[]) => invoke<Job[]>("add_sources", { sources }),
  cancel: (id: string) => invoke("cancel_job", { id }),
  retry: (id: string) => invoke("retry_job", { id }),
  delete: (ids: string[]) => invoke("delete_jobs", { ids }),
  cacheSize: () => (native ? invoke<number>("cache_size") : Promise.resolve(0)),
  clearCache: () => invoke("clear_cache"),
  pick: () =>
    open({
      multiple: true,
      title: "Selecionar vídeos",
      filters: [
        {
          name: "Vídeos e áudio",
          extensions: [
            "mp4",
            "mov",
            "mkv",
            "webm",
            "avi",
            "m4v",
            "mp3",
            "m4a",
            "wav",
            "aac",
            "flac",
            "ogg",
          ],
        },
      ],
    }),
};
export const mediaUrl = (path: string) =>
  /^https?:/.test(path) ? path : convertFileSrc(path);
