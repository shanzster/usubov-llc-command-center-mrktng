import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';

// Dev/preview-only proxy so the Newsletter page can read RSS feeds without CORS issues.
// In production this needs an equivalent serverless endpoint at /api/feed?url=…
function feedProxy() {
  const handler = async (req, res, next) => {
    if (!req.url.startsWith('/api/feed')) return next();
    const target = new URL(req.url, 'http://x').searchParams.get('url');
    if (!target || !/^https?:\/\//i.test(target)) { res.statusCode = 400; return res.end('Bad url'); }
    try {
      const r = await fetch(target, { headers: { 'user-agent': 'Mozilla/5.0 (feed reader)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' }, redirect: 'follow', signal: AbortSignal.timeout(12000) });
      const text = await r.text();
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.statusCode = r.ok ? 200 : r.status;
      res.end(text);
    } catch (e) {
      res.statusCode = 502;
      res.end(String(e.message || e));
    }
  };
  // Binary passthrough for store images: /api/fetch?url=…
  const binHandler = async (req, res, next) => {
    if (!req.url.startsWith('/api/fetch')) return next();
    const target = new URL(req.url, 'http://x').searchParams.get('url');
    if (!target || !/^https?:\/\//i.test(target)) { res.statusCode = 400; return res.end('Bad url'); }
    try {
      const r = await fetch(target, { headers: { 'user-agent': 'Mozilla/5.0' }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 25 * 1024 * 1024) { res.statusCode = 413; return res.end('Too large'); }
      res.setHeader('content-type', r.headers.get('content-type') || 'application/octet-stream');
      res.setHeader('cache-control', 'no-store');
      res.statusCode = r.ok ? 200 : r.status;
      res.end(buf);
    } catch (e) { res.statusCode = 502; res.end(String(e.message || e)); }
  };
  return { name: 'feed-proxy', configureServer: (s) => { s.middlewares.use(handler); s.middlewares.use(binHandler); }, configurePreviewServer: (s) => { s.middlewares.use(handler); s.middlewares.use(binHandler); } };
}

// Local storefront screenshots: /api/shot?url=… drives the Chrome or Edge already installed on this PC
// (puppeteer-core, nothing downloaded), so no third-party screenshot service or daily quota is involved.
const BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  `${process.env.LOCALAPPDATA || ''}/Google/Chrome/Application/chrome.exe`,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
];
let browserP = null, idleTimer = null, queue = Promise.resolve();
async function getBrowser() {
  if (!browserP) {
    const exe = BROWSERS.find((b) => b && existsSync(b));
    if (!exe) throw new Error('No Chrome or Edge found on this computer');
    const { default: puppeteer } = await import('puppeteer-core');
    browserP = puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-first-run', '--disable-gpu', '--hide-scrollbars', '--lang=en-US'] });
    browserP.catch(() => { browserP = null; });
  }
  const b = await browserP;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { browserP = null; b.close().catch(() => {}); }, 90000); // close when idle
  return b;
}
async function shoot(target, { width = 1280, height = 1600 } = {}) {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36');
    let resp = null;
    try { resp = await page.goto(target, { waitUntil: 'networkidle2', timeout: 45000 }); }
    catch (e) { if (/net::ERR|ERR_NAME|ERR_CONNECTION/.test(String(e.message))) throw new Error(`${String(e.message).match(/net::\w+/)?.[0] || 'cannot reach'} ${target}`); } // timeouts: shoot whatever has loaded
    if (resp && resp.status() >= 400) throw new Error(`store answered HTTP ${resp.status()}`);
    await new Promise((r) => setTimeout(r, 1500));
    // Hide the usual overlays (cookie bars, popups) and stop animations before shooting.
    await page.evaluate(() => {
      const kill = /cookie|consent|gdpr|popup|modal|newsletter|klaviyo|privy|drawer|overlay|age-gate|announcement-bar__close/i;
      for (const el of document.querySelectorAll('[class],[id]')) {
        const st = getComputedStyle(el);
        if ((st.position === 'fixed' || st.position === 'sticky') && kill.test(el.className + ' ' + el.id) && el.getBoundingClientRect().height > 40) el.style.display = 'none';
      }
      const style = document.createElement('style'); style.textContent = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}'; document.head.appendChild(style);
    }).catch(() => {});
    return await page.screenshot({ type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width, height } });
  } finally { await page.close().catch(() => {}); }
}
function shotProxy() {
  const handler = async (req, res, next) => {
    if (!req.url.startsWith('/api/shot')) return next();
    const q = new URL(req.url, 'http://x').searchParams;
    const target = q.get('url');
    if (!target || !/^https?:\/\//i.test(target)) { res.statusCode = 400; return res.end('Bad url'); }
    const job = queue.then(() => shoot(target, { width: Number(q.get('w')) || 1280, height: Number(q.get('h')) || 1600 }));
    queue = job.catch(() => {});
    try {
      const buf = await job;
      res.setHeader('content-type', 'image/jpeg'); res.setHeader('cache-control', 'no-store'); res.statusCode = 200; res.end(buf);
    } catch (e) { res.statusCode = 502; res.end(`local browser: ${e.message || e}`); }
  };
  return { name: 'shot-proxy', configureServer: (s) => { s.middlewares.use(handler); }, configurePreviewServer: (s) => { s.middlewares.use(handler); } };
}

export default defineConfig({
  plugins: [react(), feedProxy(), shotProxy()],
});
