// Inspect public markup without executing scripts supplied by the page.
export function linksIn(text, base) {
  const normalized = text.replaceAll('\\/', '/').replaceAll('&amp;', '&').replaceAll('\\u0026', '&');
  const found = [];
  const add = (value) => {
    try {
      const u = new URL(value, base);
      if (['https:', 'http:'].includes(u.protocol) && !u.username && !u.password && !found.includes(u.href)) found.push(u.href);
    } catch {}
  };
  for (const m of normalized.matchAll(/(?:src|href|content|data-src)\s*=\s*["']([^"']+)["']/gi)) add(m[1]);
  for (const m of normalized.matchAll(/https?:\/\/[^\s"'<>`\\]+/g)) add(m[0]);
  return found;
}
export function isMedia(url) { return /\.(m3u8|mp4|webm|mov|m4v|mpd)$/i.test(new URL(url).pathname); }
export function vturbMedia(script) {
  // VTurb exposes the public media ID through its poster URL; never use DRM assets.
  if (/drm\s*:\s*(?:!0|true)/.test(script)) return null;
  const match = script.match(/https:\/\/cdn\.converteai\.net\/([a-zA-Z0-9-]+)\/([a-f0-9]{24})\/poster\.jpg/);
  return match ? `https://cdn.converteai.net/${match[1]}/${match[2]}/main.m3u8` : null;
}
async function readPage(url, referer) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0', ...(referer ? { Referer: referer } : {}) } });
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  const type = response.headers.get('content-type') || '';
  if (/video\/|audio\/|mpegurl|dash\+xml/i.test(type)) { await response.body?.cancel(); return { media: response.url }; }
  const reader = response.body.getReader(); let size = 0; const chunks = [];
  while (true) { const { value, done } = await reader.read(); if (done) break; size += value.length; if (size > 3_000_000) { await reader.cancel(); throw Error('Página muito grande'); } chunks.push(value); }
  return { url: response.url, text: Buffer.concat(chunks).toString('utf8') };
}
export async function resolvePage(source) {
  if (isMedia(source)) return { url: source };
  const seen = new Set();
  async function inspect(url, depth, referer) {
    if (seen.has(url) || seen.size >= 10 || depth > 2) return null;
    seen.add(url);
    const page = await readPage(url, referer);
    if (page.media) return { url: page.media, referer };
    const title = page.text.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim();
    const links = linksIn(page.text, page.url);
    for (const player of links.filter(u => /^https:\/\/scripts\.converteai\.net\/[^/]+\/players\/[^/]+\/(?:v\d+\/)?player\.js/.test(u)).slice(0, 3)) {
      const script = await readPage(player, page.url);
      const media = vturbMedia(script.text || '');
      if (media) return { url: media, referer: page.url, title };
    }
    const direct = links.find(isMedia);
    if (direct) return { url: direct, referer: page.url, title };
    for (const tag of page.text.matchAll(/<iframe\b[^>]*>/gi)) {
      for (const frame of linksIn(tag[0], page.url)) {
        try { const result = await inspect(frame, depth + 1, page.url); if (result) return { ...result, title: result.title || title }; } catch {}
      }
    }
    return null;
  }
  try { return await inspect(source, 0) || { url: source }; }
  catch { return { url: source }; } // yt-dlp gets the original URL as a second detection strategy.
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  console.log(JSON.stringify(await resolvePage(process.argv[2])));
}
