import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linksIn, vturbMedia, isMedia, resolvePage } from '../src-tauri/resources/resolve-media.mjs';
test('preserves signed queries and relative video URLs', () => {
 assert.deepEqual(linksIn('<video src="/a.mp4?sig=x,y&amp;b=2">', 'https://example.com/page'), ['https://example.com/a.mp4?sig=x,y&b=2']);
 assert.ok(isMedia('https://cdn.example.com/a.m3u8?token=a'));
 assert.deepEqual(linksIn('<iframe src="file:///etc/passwd">', 'https://example.com'), []);
});
test('VTurb public media is resolved, DRM is refused', () => {
 const js = 'video:{poster:"https://cdn.converteai.net/account/692a2ffe41399c0116154fa1/poster.jpg",drm:!1}';
 assert.equal(vturbMedia(js), 'https://cdn.converteai.net/account/692a2ffe41399c0116154fa1/main.m3u8');
 assert.equal(vturbMedia(js.replace('drm:!1', 'drm:!0')), null);
});
test('direct streams retain query parameters', async () => {
 const url = 'https://cdn.example.com/main.m3u8?token=a,b';
 assert.deepEqual(await resolvePage(url), {url});
});
test('follows iframe and keeps page referer without running scripts', async () => {
 const original = globalThis.fetch;
 const pages = new Map([
  ['https://example.com/page', '<title>Lesson</title><iframe src="/embed"></iframe>'],
  ['https://example.com/embed', '<video src="/video.mp4?token=a,b"></video>'],
 ]);
 globalThis.fetch = async url => { const response = new Response(pages.get(url), {headers:{'content-type':'text/html'}}); Object.defineProperty(response, 'url', {value:url}); return response; };
 try { assert.deepEqual(await resolvePage('https://example.com/page'), {url:'https://example.com/video.mp4?token=a,b', referer:'https://example.com/embed', title:'Lesson'}); }
 finally { globalThis.fetch = original; }
});
test('unsupported page falls back to the original extractor URL', async () => {
 const original = globalThis.fetch;
 globalThis.fetch = async () => {throw Error('network unavailable')};
 try { assert.deepEqual(await resolvePage('https://example.com/page'), {url:'https://example.com/page'}); }
 finally { globalThis.fetch = original; }
});
