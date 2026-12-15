import { describe, it, expect, vi } from "vitest";
import {
  detectPlatform,
  parseLinks,
  time,
  transcript,
  type Job,
} from "./types";
import { documentText, safeName, documentBytes } from "./export";
import { readFileSync } from "node:fs";
const job = {
  title: "Ação & criação — Olá!",
  source: "https://youtube.com/watch?v=abc",
  segments: [
    { start: 0, end: 2, text: "Olá, ação e emoção." },
    { start: 2, end: 5, text: "Uma segunda frase." },
  ],
} as Job;
describe("Importação e exportação", () => {
  it("distingue redes sociais, páginas e mídia direta", () => {
    expect(detectPlatform("https://vm.tiktok.com/a")).toBe("tiktok");
    expect(detectPlatform("https://youtube.com.attacker.test/a")).toBe("web");
    expect(detectPlatform("https://cdn.example.com/main.m3u8?t=a,b")).toBe("stream");
    expect(detectPlatform("file:///etc/passwd")).toBeNull();
    expect(detectPlatform("https://u:p@example.com")).toBeNull();
    expect(detectPlatform("http://youtu.be/a")).toBe("youtube");
  });
  it("divide colagens em lote e evita repetição", () => {
    expect(parseLinks("https://cdn.example.com/a.m3u8?token=a,b")).toEqual(["https://cdn.example.com/a.m3u8?token=a,b"]);
    expect(
      parseLinks("https://youtu.be/a\nhttps://youtu.be/b https://youtu.be/a"),
    ).toEqual(["https://youtu.be/a", "https://youtu.be/b"]);
  });
  it("formata vídeos maiores que uma hora", () => {
    expect(time(7161)).toBe("1:59:21");
  });
  it("preserva todo o texto e acentos no TXT e Markdown", () => {
    expect(transcript(job)).toBe("Olá, ação e emoção. Uma segunda frase.");
    expect(documentText(job, "md")).toContain("# Ação & criação — Olá!");
    expect(
      new TextDecoder().decode(
        new TextEncoder().encode(documentText(job, "txt")),
      ),
    ).toContain("ação e emoção");
  });
  it("neutraliza separadores em nomes de exportação", () => {
    expect(safeName("../a/b:c")).not.toMatch(/[/:]/);
  });
  it("gera PDF real multipágina com o roteiro completo", async () => {
    const bytes = readFileSync("public/fonts/NotoSans-Regular.ttf");
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      arrayBuffer: async () =>
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    }));
    const long = {
      ...job,
      segments: Array.from({ length: 600 }, (_, i) => ({
        start: i,
        end: i + 1,
        text: `Frase ${i}: ação, criação, coração e precisão.`,
      })),
    };
    const pdf = await documentBytes(long, "pdf");
    const text = new TextDecoder().decode(pdf);
    expect(text.startsWith("%PDF")).toBe(true);
    expect((text.match(/\/Type \/Page\b/g) || []).length).toBeGreaterThan(5);
    vi.unstubAllGlobals();
  }, 20000);
});
