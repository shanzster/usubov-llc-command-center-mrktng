// Public Shopify storefront reader. No login, no API key: every Shopify store exposes /products.json
// unless it is password-protected. Goes through the local proxy to avoid CORS.
const PROXY_TEXT = (u) => `/api/feed?url=${encodeURIComponent(u)}`;
const PROXY_BIN = (u) => `/api/fetch?url=${encodeURIComponent(u)}`;

export function storeOrigin(storeUrl) {
  try { const u = new URL(storeUrl.startsWith('http') ? storeUrl : `https://${storeUrl}`); return u.origin; } catch { return null; }
}

export async function fetchCatalog(storeUrl, { maxPages = 4 } = {}) {
  const origin = storeOrigin(storeUrl);
  if (!origin) throw new Error('Enter the store URL first (Links & accounts).');
  const products = [];
  for (let page = 1; page <= maxPages; page++) {
    const r = await fetch(PROXY_TEXT(`${origin}/products.json?limit=250&page=${page}`), { signal: AbortSignal.timeout(20000) });
    if (r.status === 401 || r.status === 403) throw new Error('The store is password-protected or blocks product listings. Remove the storefront password or export the images from Shopify admin.');
    if (!r.ok) throw new Error(`Store answered HTTP ${r.status}. Check the URL.`);
    let json;
    try { json = JSON.parse(await r.text()); } catch { throw new Error('This does not look like a Shopify storefront (no products.json).'); }
    const list = json.products || [];
    for (const p of list) {
      products.push({
        id: String(p.id), title: p.title, handle: p.handle, url: `${origin}/products/${p.handle}`, type: p.product_type || '', vendor: p.vendor || '',
        price: p.variants?.[0]?.price || '', tags: (p.tags || []).slice(0, 8), images: (p.images || []).map((i) => i.src).slice(0, 6), publishedAt: p.published_at || '',
      });
    }
    if (list.length < 250) break;
  }
  return { fetchedAt: new Date().toISOString(), origin, products };
}

export async function fetchImageFile(url, name) {
  const r = await fetch(PROXY_BIN(url), { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`Image download failed (HTTP ${r.status})`);
  const blob = await r.blob();
  const type = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
  const ext = type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
  return new File([blob], `${name}.${ext}`, { type });
}

/** Shopify CDN URLs accept a size suffix; strip it to get the original. */
export function fullSize(src) { return src.replace(/_(\d+x\d*|\d*x\d+|small|medium|large|grande|compact|icon|thumb)(\.[a-z]+)(\?|$)/i, '$2$3'); }


/**
 * Live screenshot. First the local browser through the dev server (/api/shot: Chrome or Edge on this PC,
 * no quota), then thum.io (keyless), then microlink.io (free tier, ~50 a day) as last resorts.
 */
export async function fetchScreenshot(storeUrl) {
  const origin = storeOrigin(storeUrl);
  if (!origin) throw new Error('Enter the store URL first.');
  const errors = [];
  // 0. local browser
  try {
    const r = await fetch(`/api/shot?url=${encodeURIComponent(origin)}`, { signal: AbortSignal.timeout(90000) });
    if (r.ok) { const blob = await r.blob(); if (blob.type.startsWith('image/') && blob.size > 5000) return blob; }
    errors.push(r.status === 404 ? 'local browser: not available on this server' : (await r.text().catch(() => '')) || `local browser HTTP ${r.status}`);
  } catch (e) { errors.push(`local browser: ${e.message}`); }
  // 1. thum.io
  try {
    const r = await fetch(PROXY_BIN(`https://image.thum.io/get/width/1280/crop/1600/noanimate/${origin}`), { signal: AbortSignal.timeout(60000) });
    if (r.ok) { const blob = await r.blob(); if (blob.type.startsWith('image/') && blob.size > 5000) return blob; }
    errors.push(`thum.io HTTP ${r.status}`);
  } catch (e) { errors.push(`thum.io: ${e.message}`); }
  // 2. microlink
  try {
    const r = await fetch(PROXY_TEXT(`https://api.microlink.io/?url=${encodeURIComponent(origin)}&screenshot=true&meta=false&viewport.width=1280&viewport.height=1600`), { signal: AbortSignal.timeout(60000) });
    if (r.status === 429) throw new Error('daily limit reached');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = JSON.parse(await r.text());
    const src = j?.data?.screenshot?.url;
    if (!src) throw new Error(j?.message || 'no image returned');
    const img = await fetch(PROXY_BIN(src), { signal: AbortSignal.timeout(60000) });
    if (!img.ok) throw new Error('download failed');
    return img.blob();
  } catch (e) { errors.push(`microlink: ${e.message}`); }
  throw new Error(`Could not capture the storefront (${errors.join('; ')}).`);
}
