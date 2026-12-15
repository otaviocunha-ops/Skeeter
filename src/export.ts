import { save, open } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";

import type { Job, Format } from "./types";
import { transcript } from "./types";
export const safeName = (title: string) =>
  title
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .trim()
    .slice(0, 130) || "transcricao";
export function documentText(job: Job, format: Format) {
  return format === "md"
    ? `# ${job.title}\n\nFonte: ${job.source}\n\n## Transcrição\n\n${transcript(job)}\n`
    : `${job.title}\n${job.source}\n\n${transcript(job)}\n`;
}
export async function documentBytes(
  job: Job,
  format: Format,
): Promise<Uint8Array> {
  if (format !== "pdf")
    return new TextEncoder().encode(documentText(job, format));
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  // Embedded Unicode font keeps accents and common non-Latin text intact.
  const font = await fetch("/fonts/NotoSans-Regular.ttf").then((r) => {
    if (!r.ok) throw Error("Fonte do PDF indisponível");
    return r.arrayBuffer();
  });
  let binary = "";
  for (const byte of new Uint8Array(font)) binary += String.fromCharCode(byte);
  pdf.addFileToVFS("NotoSans.ttf", btoa(binary));
  pdf.addFont("NotoSans.ttf", "NotoSans", "normal");
  pdf.setFont("NotoSans");
  let y = 24;
  pdf.setFontSize(19);
  const heading = pdf.splitTextToSize(job.title, 166) as string[];
  for (const line of heading) {
    if (y > 270) {
      pdf.addPage();
      y = 24;
    }
    pdf.text(line, 22, y);
    y += 9;
  }
  y += 5;
  pdf.setFontSize(9);
  pdf.setTextColor(100);
  for (const line of pdf.splitTextToSize(job.source, 166) as string[]) {
    if (y > 272) {
      pdf.addPage();
      y = 24;
    }
    pdf.text(line, 22, y);
    y += 5;
  }
  y += 10;
  pdf.setTextColor(35);
  pdf.setFontSize(11);
  for (const line of pdf.splitTextToSize(
    transcript(job) || "Nenhuma fala detectada.",
    166,
  ) as string[]) {
    if (y > 273) {
      pdf.addPage();
      y = 24;
    }
    pdf.text(line, 22, y);
    y += 6;
  }
  const count = pdf.getNumberOfPages();
  for (let p = 1; p <= count; p++) {
    pdf.setPage(p);
    pdf.setFontSize(8);
    pdf.setTextColor(130);
    pdf.text(`${p} / ${count}`, 188, 286, { align: "right" });
  }
  return new Uint8Array(pdf.output("arraybuffer"));
}
export async function exportJobs(jobs: Job[], format: Format): Promise<number> {
  if (!jobs.length) return 0;
  if (jobs.length === 1) {
    const path = await save({
      defaultPath: `${safeName(jobs[0].title)}.${format}`,
      filters: [{ name: format.toUpperCase(), extensions: [format] }],
    });
    if (!path) return 0;
    await writeFile(path, await documentBytes(jobs[0], format));
    return 1;
  }
  const folder = await open({
    directory: true,
    title: "Salvar roteiros nesta pasta",
  });
  if (typeof folder !== "string") return 0;
  // IDs prevent collisions and accidental overwrites in batch exports.
  for (const job of jobs)
    await writeFile(
      `${folder}/${safeName(job.title)}-${job.id.slice(0, 8)}.${format}`,
      await documentBytes(job, format),
    );
  return jobs.length;
}
