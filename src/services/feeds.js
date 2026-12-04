// Fetch and parse RSS / Atom feeds. Tries the local proxy first, then a public CORS relay.
const PROXIES = [
  (u) => `/api/feed?url=${encodeURIComponent(u)}`,
  (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
];

export const DEFAULT_SOURCES = [
  { id: 'shopify', name: 'Shopify Blog', url: 'https://www.shopify.com/blog/feed', topic: 'E-commerce' },
  { id: 'practical', name: 'Practical Ecommerce', url: 'https://www.practicalecommerce.com/feed', topic: 'E-commerce' },
  { id: 'modernretail', name: 'Modern Retail', url: 'https://www.modernretail.co/feed/', topic: 'Retail & DTC' },
  { id: 'sel', name: 'Search Engine Land', url: 'https://searchengineland.com/feed', topic: 'Google Ads & SEO' },
  { id: 'smt', name: 'Social Media Today', url: 'https://www.socialmediatoday.com/feeds/news/', topic: 'Social' },
  { id: 'later', name: 'Later Blog', url: 'https://later.com/blog/feed/', topic: 'Social' },
  { id: 'googleads', name: 'Google Ads & Commerce', url: 'https://blog.google/products/ads-commerce/rss/', topic: 'Google Ads & SEO' },
];

function text(el, sel) { const n = el.querySelector(sel); return n ? n.textContent.trim() : ''; }
function strip(html) { const d = document.createElement('div'); d.innerHTML = html || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); }

export function parseFeed(xml, source) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('Not a valid feed');
  const items = [];
  doc.querySelectorAll('item').forEach((it) => {
    items.push({ title: text(it, 'title'), link: text(it, 'link') || it.querySelector('guid')?.textContent?.trim() || '', date: text(it, 'pubDate') || text(it, 'date'), summary: strip(text(it, 'description') || it.getElementsByTagName('content:encoded')[0]?.textContent).slice(0, 320) });
  });
  doc.querySelectorAll('entry').forEach((it) => {
    const linkEl = it.querySelector('link[rel="alternate"]') || it.querySelector('link');
    items.push({ title: text(it, 'title'), link: linkEl?.getAttribute('href') || '', date: text(it, 'published') || text(it, 'updated'), summary: strip(text(it, 'summary') || text(it, 'content')).slice(0, 320) });
  });
  return items.filter((i) => i.title && i.link).map((i) => ({ ...i, id: `${source.id}:${i.link}`, sourceId: source.id, source: source.name, topic: source.topic, ts: Date.parse(i.date) || 0 }));
}

export async function fetchFeed(source) {
  let lastErr;
  for (const p of PROXIES) {
    try {
      const r = await fetch(p(source.url), { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const xml = await r.text();
      return parseFeed(xml, source);
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('Could not fetch');
}

export async function fetchAll(sources) {
  const results = await Promise.allSettled(sources.map(fetchFeed));
  const items = []; const errors = [];
  results.forEach((r, i) => { if (r.status === 'fulfilled') items.push(...r.value); else errors.push({ source: sources[i].name, error: r.reason?.message || 'failed' }); });
  items.sort((a, b) => b.ts - a.ts);
  return { items, errors };
}
