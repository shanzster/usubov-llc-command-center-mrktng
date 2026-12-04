// Meta Graph API: per-brand system-user tokens, account discovery, and publishing to Instagram
// and Facebook Pages straight from the browser. Tokens never enter app state, exports or Firestore:
// a browser-saved token wins, otherwise VITE_META_TOKEN_<BRANDID> from .env.local pre-fills it.
const KEY = 'mcc_meta_tokens';
export const GRAPH_VERSION = 'v23.0';
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
export const REQUIRED_PERMISSIONS = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'instagram_basic', 'instagram_content_publish'];

function stored() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }
const envToken = (brandId) => (brandId ? import.meta.env[`VITE_META_TOKEN_${brandId.toUpperCase()}`] || '' : '');
export const getMetaToken = (brandId) => stored()[brandId] || envToken(brandId) || '';
export const metaTokenSource = (brandId) => (stored()[brandId] ? 'browser' : envToken(brandId) ? 'env' : 'none');
export const metaReady = (brandId) => !!getMetaToken(brandId);
export function setMetaToken(brandId, token) {
  const all = stored();
  const t = (token || '').trim();
  if (t && t !== envToken(brandId)) all[brandId] = t; else delete all[brandId];
  localStorage.setItem(KEY, JSON.stringify(all));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function graph(path, { token, method = 'GET', params = {}, signal } = {}) {
  const url = new URL(`${GRAPH}/${String(path).replace(/^\//, '')}`);
  const body = new URLSearchParams();
  const inQuery = method === 'GET' || method === 'DELETE';
  const target = inQuery ? url.searchParams : body;
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    target.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  }
  target.set('access_token', token);
  const r = await fetch(url, { method, body: inQuery ? undefined : body, signal: signal || AbortSignal.timeout(90000) });
  let j = {};
  try { j = await r.json(); } catch { /* non-JSON body */ }
  if (!r.ok || j.error) {
    const er = j.error || {};
    const e = new Error(er.error_user_msg || er.message || `Meta answered HTTP ${r.status}`);
    e.code = `meta_${er.code ?? r.status}`; e.subcode = er.error_subcode; e.type = er.type; e.title = er.error_user_title;
    throw e;
  }
  return j;
}

/** Friendly text for a Graph API error. */
export function describeMetaError(e) {
  const code = Number(String(e?.code || '').replace('meta_', ''));
  if (e?.code === 'NO_TOKEN') return e.message;
  if (/pages_messaging permission is reviewed|app is live|instagram_manage_messages permission is reviewed/i.test(e?.message || '')) return `Meta app not approved for messaging yet: ${e.message} Reading messages works in Development mode; sending to customers needs the app switched to Live and Advanced Access for pages_messaging (and instagram_manage_messages) granted through App Review at developers.facebook.com.`;
  if (code === 190) return `Meta token rejected (${e.message}). Generate a new system-user token in Business Settings and paste it in Settings → Meta publishing.`;
  if ([10, 200, 203, 299].includes(code)) return `Meta refused: missing permission. ${e.message} Check the system user has the Page assigned with full control and the token includes ${REQUIRED_PERMISSIONS.join(', ')}.`;
  if ([4, 17, 32, 613].includes(code)) return `Meta rate limit reached. ${e.message} Wait a few minutes and try again.`;
  if (code === 9004 || code === 36003) return `Instagram could not fetch the image or video from its URL. ${e.message}`;
  if (e?.name === 'TimeoutError') return 'Meta did not answer in time. Try again.';
  return e?.message || 'Unknown Meta error';
}

/**
 * discoverMeta(token) → { user, granted, missing, pages: [{ id, name, ig: { id, username } | null }] }
 * Works for system-user tokens: /me is the system user, /me/accounts the Pages it is assigned to.
 */
export async function discoverMeta(token) {
  const user = await graph('me', { token, params: { fields: 'id,name' } });
  const perms = await graph('me/permissions', { token });
  const granted = (perms.data || []).filter((p) => p.status === 'granted').map((p) => p.permission);
  const pages = await graph('me/accounts', { token, params: { fields: 'id,name,instagram_business_account{id,username}', limit: 50 } });
  return {
    user,
    granted,
    missing: REQUIRED_PERMISSIONS.filter((p) => !granted.includes(p)),
    pages: (pages.data || []).map((p) => ({ id: p.id, name: p.name, ig: p.instagram_business_account ? { id: p.instagram_business_account.id, username: p.instagram_business_account.username } : null })),
  };
}

async function pageToken(pageId, userToken) {
  const p = await graph(pageId, { token: userToken, params: { fields: 'access_token' } });
  if (!p.access_token) throw new Error('Could not get a Page token. Is the Page assigned to this system user?');
  return p.access_token;
}

async function waitForContainer(id, token, { tries = 40, every = 3000 } = {}) {
  for (let i = 0; i < tries; i++) {
    const s = await graph(id, { token, params: { fields: 'status_code,status' } });
    if (s.status_code === 'FINISHED') return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram could not process the media (${s.status || s.status_code}).`);
    await sleep(every);
  }
  throw new Error('Instagram is still processing the media. Try publishing again in a minute.');
}

/**
 * publishInstagram({ igUserId, token, caption, media: [{ url, video }], format, onStatus }) → { id, permalink }
 * Single image, reel (video), story, or carousel (2–10 items). Media must be public URLs (Cloudinary).
 */
export async function publishInstagram({ igUserId, token, caption, media, format, onStatus }) {
  if (!media.length) throw new Error('Instagram needs at least one image or video attached.');
  const mediaParams = (m, carousel) => (m.video ? { media_type: carousel ? 'VIDEO' : 'REELS', video_url: m.url } : { image_url: m.url });
  let creationId;
  if (format === 'carousel' || media.length > 1) {
    if (media.length < 2 || media.length > 10) throw new Error('An Instagram carousel needs 2 to 10 items.');
    const children = [];
    for (let i = 0; i < media.length; i++) {
      onStatus?.(`Uploading item ${i + 1} of ${media.length}…`);
      const c = await graph(`${igUserId}/media`, { token, method: 'POST', params: { is_carousel_item: true, ...mediaParams(media[i], true) } });
      children.push(c.id);
    }
    onStatus?.('Waiting for Instagram to process the items…');
    for (const id of children) await waitForContainer(id, token);
    const c = await graph(`${igUserId}/media`, { token, method: 'POST', params: { media_type: 'CAROUSEL', children: children.join(','), caption } });
    creationId = c.id;
  } else {
    const m = media[0];
    const params = format === 'story'
      ? { media_type: 'STORIES', ...(m.video ? { video_url: m.url } : { image_url: m.url }) }
      : { ...mediaParams(m, false), caption };
    onStatus?.(m.video ? 'Uploading video to Instagram…' : 'Uploading image to Instagram…');
    const c = await graph(`${igUserId}/media`, { token, method: 'POST', params });
    creationId = c.id;
  }
  onStatus?.('Waiting for Instagram to process the media…');
  await waitForContainer(creationId, token);
  onStatus?.('Publishing…');
  const pub = await graph(`${igUserId}/media_publish`, { token, method: 'POST', params: { creation_id: creationId } });
  let permalink = '';
  try { permalink = (await graph(pub.id, { token, params: { fields: 'permalink' } })).permalink || ''; } catch { /* optional */ }
  return { id: pub.id, permalink };
}

/**
 * publishFacebook({ pageId, token, message, link, media, format, onStatus }) → { id, permalink }
 * Photo, multi-photo, video, or text/link post on a Page. Uses a Page token fetched with the system-user token.
 */
export async function publishFacebook({ pageId, token: userToken, message, link, media, format, onStatus }) {
  if (format === 'story') throw new Error('Facebook Stories cannot be published through the API from here yet. Post the story by hand.');
  onStatus?.('Getting Page access…');
  const token = await pageToken(pageId, userToken);
  const videos = media.filter((m) => m.video);
  const images = media.filter((m) => !m.video);
  let postId;
  if (videos.length) {
    if (media.length > 1) throw new Error('Facebook takes one video per post. Attach a single video.');
    onStatus?.('Uploading video to Facebook…');
    const v = await graph(`${pageId}/videos`, { token, method: 'POST', params: { file_url: videos[0].url, description: message } });
    postId = v.id;
  } else if (images.length === 1) {
    onStatus?.('Uploading photo to Facebook…');
    const p = await graph(`${pageId}/photos`, { token, method: 'POST', params: { url: images[0].url, message } });
    postId = p.post_id || p.id;
  } else if (images.length > 1) {
    const ids = [];
    for (let i = 0; i < images.length; i++) {
      onStatus?.(`Uploading photo ${i + 1} of ${images.length}…`);
      const p = await graph(`${pageId}/photos`, { token, method: 'POST', params: { url: images[i].url, published: 'false' } });
      ids.push(p.id);
    }
    onStatus?.('Publishing…');
    const params = { message };
    ids.forEach((id, i) => { params[`attached_media[${i}]`] = { media_fbid: id }; });
    const f = await graph(`${pageId}/feed`, { token, method: 'POST', params });
    postId = f.id;
  } else {
    if (!message) throw new Error('Nothing to post: add a caption or attach a creative.');
    onStatus?.('Publishing…');
    const f = await graph(`${pageId}/feed`, { token, method: 'POST', params: { message, link } });
    postId = f.id;
  }
  let permalink = '';
  try { permalink = (await graph(postId, { token, params: { fields: 'permalink_url' } })).permalink_url || ''; } catch { /* optional */ }
  return { id: postId, permalink };
}

const isVideoAsset = (a) => a.type === 'video' || a.cloudinary?.resourceType === 'video' || /^video\//.test(a.mime || '');

/**
 * publishPost({ post, brand, account, assets, caption, onStatus }) → { id, permalink, discovered? }
 * Routes to Instagram or Facebook. Assets must already have public URLs (asset.fileUrl).
 * If the sub-account has no Meta id yet, discovers it from the token and returns it in `discovered`.
 */
export async function publishPost({ post, brand, account, assets, caption, onStatus }) {
  const token = getMetaToken(post.brandId);
  if (!token) { const e = new Error(`No Meta token for ${brand?.name || post.brandId}. Add it in Settings → Meta publishing.`); e.code = 'NO_TOKEN'; throw e; }
  if (!['instagram', 'facebook'].includes(post.platform)) throw new Error(`${post.platform} publishing is not connected yet.`);
  const missing = assets.filter((a) => !a.fileUrl || !/^https?:\/\//.test(a.fileUrl));
  if (missing.length) throw new Error(`"${missing[0].name}" has no public URL. Meta needs creatives hosted on Cloudinary.`);
  const media = assets.map((a) => ({ url: a.fileUrl, video: isVideoAsset(a) }));

  let metaId = account?.metaId;
  let discovered = null;
  if (!metaId) {
    onStatus?.('Looking up the Meta account…');
    const d = await discoverMeta(token);
    const page = d.pages[0];
    if (!page) throw new Error('This token has no Facebook Page assigned. Assign the Page to the system user in Business Settings.');
    discovered = { page, ig: page.ig };
    metaId = post.platform === 'instagram' ? page.ig?.id : page.id;
    if (!metaId) throw new Error(`The ${page.name} Page has no Instagram business account linked.`);
  }

  const result = post.platform === 'instagram'
    ? await publishInstagram({ igUserId: metaId, token, caption, media, format: post.format, onStatus })
    : await publishFacebook({ pageId: metaId, token, message: caption, media, format: post.format, link: post.format === 'text' ? brand?.storeUrl : undefined, onStatus });
  return { ...result, discovered };
}

// ---------------------------------------------------------------------------------------------
// Reading: profiles, feeds and comments. Cached in memory per key so moving between pages is free.
const cache = new Map();
const pageTokens = new Map();
const inflight = new Map();
export function cached(key, ttlMs, fn, { force = false } = {}) {
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < ttlMs) return Promise.resolve(hit.value);
  if (inflight.has(key)) return inflight.get(key); // StrictMode and sibling components share one request
  const p = Promise.resolve().then(fn).then((value) => { cache.set(key, { at: Date.now(), value }); return value; }).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
/** One account lookup per brand token, shared by every component that needs the ids. */
const discoveries = new Map();
export function discoverMetaOnce(brandId, token) {
  const k = `${brandId}:${token.slice(-12)}`;
  if (!discoveries.has(k)) discoveries.set(k, discoverMeta(token).catch((e) => { discoveries.delete(k); throw e; }));
  return discoveries.get(k);
}
export function invalidateMeta(prefix) { for (const k of [...cache.keys()]) if (k.startsWith(prefix)) cache.delete(k); }
async function pageTokenCached(pageId, userToken) {
  if (!pageTokens.has(pageId)) pageTokens.set(pageId, await pageToken(pageId, userToken));
  return pageTokens.get(pageId);
}
const asArray = (edge) => edge?.data || [];
/** Follow paging.next up to maxPages times and return every item. */
async function allPages(first, { maxPages = 3 } = {}) {
  const out = [...asArray(first)];
  let next = first?.paging?.next;
  for (let i = 1; i < maxPages && next; i++) {
    const r = await fetch(next, { signal: AbortSignal.timeout(60000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) break;
    out.push(...asArray(j));
    next = j.paging?.next;
  }
  return out;
}

export const fetchInstagramProfile = (igUserId, token) => graph(igUserId, { token, params: { fields: 'username,name,biography,website,profile_picture_url,followers_count,follows_count,media_count' } });

/** Latest media on the account, newest first: { id, caption, media_type, media_url, thumbnail_url, permalink, timestamp, like_count, comments_count }. */
export async function fetchInstagramMedia(igUserId, token, { limit = 30 } = {}) {
  const r = await graph(`${igUserId}/media`, { token, params: { fields: 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count', limit } });
  return asArray(r);
}

export async function fetchFacebookPage(pageId, token) {
  const p = await graph(pageId, { token, params: { fields: 'name,about,fan_count,followers_count,link,picture{url}' } });
  return { ...p, picture_url: p.picture?.data?.url || '' };
}

/** Latest Page posts, newest first: { id, message, created_time, full_picture, permalink_url, likes, comments, shares }. */
export async function fetchFacebookPosts(pageId, userToken, { limit = 25 } = {}) {
  const token = await pageTokenCached(pageId, userToken);
  const r = await graph(`${pageId}/posts`, { token, params: { fields: 'id,message,created_time,full_picture,permalink_url,shares,likes.summary(true).limit(0),comments.summary(true).limit(0)', limit } });
  return asArray(r).map((p) => ({ ...p, likes: p.likes?.summary?.total_count || 0, comments: p.comments?.summary?.total_count || 0, shares: p.shares?.count || 0 }));
}

/**
 * Comments on recent posts, flattened and newest first:
 * { id, platform, text, from, at, likes, isOwn, replies: [{ id, text, from, at, isOwn }], post: { id, thumb, permalink, caption, at } }
 */
export async function fetchInstagramComments(igUserId, token, { ownUsername = '', mediaLimit = 50, maxPages = 3 } = {}) {
  const r = await graph(`${igUserId}/media`, { token, params: { fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,comments_count,comments.limit(30){id,text,username,timestamp,like_count,hidden,replies.limit(15){id,text,username,timestamp}}', limit: mediaLimit } });
  const out = [];
  for (const m of await allPages(r, { maxPages })) {
    const post = { id: m.id, thumb: m.thumbnail_url || m.media_url || '', permalink: m.permalink, caption: m.caption || '', at: m.timestamp };
    for (const c of asArray(m.comments)) {
      out.push({
        id: c.id, platform: 'instagram', text: c.text || '', from: c.username || 'instagram user', at: c.timestamp, likes: c.like_count || 0, hidden: !!c.hidden, isOwn: !!ownUsername && c.username === ownUsername, post,
        replies: asArray(c.replies).map((x) => ({ id: x.id, text: x.text || '', from: x.username || '', at: x.timestamp, isOwn: !!ownUsername && x.username === ownUsername })).sort((a, b) => a.at.localeCompare(b.at)),
      });
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

export async function fetchFacebookComments(pageId, userToken, { postLimit = 50, maxPages = 3 } = {}) {
  const token = await pageTokenCached(pageId, userToken);
  const r = await graph(`${pageId}/posts`, { token, params: { fields: 'id,message,created_time,full_picture,permalink_url,comments.limit(30){id,message,from,created_time,like_count,is_hidden,comments.limit(15){id,message,from,created_time}}', limit: postLimit } });
  const out = [];
  for (const p of await allPages(r, { maxPages })) {
    const post = { id: p.id, thumb: p.full_picture || '', permalink: p.permalink_url, caption: p.message || '', at: p.created_time };
    for (const c of asArray(p.comments)) {
      out.push({
        id: c.id, platform: 'facebook', text: c.message || '', from: c.from?.name || 'Facebook user', at: c.created_time, likes: c.like_count || 0, hidden: !!c.is_hidden, isOwn: c.from?.id === pageId, post,
        replies: asArray(c.comments).map((x) => ({ id: x.id, text: x.message || '', from: x.from?.name || '', at: x.created_time, isOwn: x.from?.id === pageId })).sort((a, b) => a.at.localeCompare(b.at)),
      });
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/** moderateComment({ platform, commentId, action: 'hide' | 'unhide' | 'delete', token, pageId }). Hidden comments stay visible to their author only. */
export async function moderateComment({ platform, commentId, action, token, pageId }) {
  const t = platform === 'instagram' ? token : await pageTokenCached(pageId, token);
  if (action === 'delete') return graph(commentId, { token: t, method: 'DELETE' });
  const flag = action === 'hide';
  return graph(commentId, { token: t, method: 'POST', params: platform === 'instagram' ? { hide: flag } : { is_hidden: flag } });
}

/** Reply to a comment as the brand. Instagram replies go under the comment; Facebook replies are nested comments. */
export async function replyToComment({ platform, commentId, message, token, pageId }) {
  if (!message?.trim()) throw new Error('Write a reply first.');
  if (platform === 'instagram') return graph(`${commentId}/replies`, { token, method: 'POST', params: { message } });
  const pt = await pageTokenCached(pageId, token);
  return graph(`${commentId}/comments`, { token: pt, method: 'POST', params: { message } });
}

// ---------------------------------------------------------------------------------------------
// Messages (Messenger + Instagram DMs). Needs pages_messaging and instagram_manage_messages on the token;
// without them Meta answers with error 200 / 230 and the error carries needsPermission = true.
function permissionError(e) {
  if (['meta_200', 'meta_230', 'meta_10'].includes(e?.code)) e.needsPermission = true;
  throw e;
}
/**
 * fetchConversations(pageId, userToken, platform 'messenger' | 'instagram') → newest first:
 * { id, platform, name, participantId, updated, unread, messages: [{ id, text, from, at, isOwn }] }
 */
export async function fetchConversations(pageId, userToken, platform) {
  const token = await pageTokenCached(pageId, userToken);
  const r = await graph(`${pageId}/conversations`, { token, params: { platform, fields: 'id,updated_time,unread_count,participants,messages.limit(20){id,message,from,created_time}', limit: 25 } }).catch(permissionError);
  return asArray(r).map((c) => {
    const parts = asArray(c.participants);
    const other = parts.find((p) => p.id !== pageId) || parts[0] || {};
    return {
      id: c.id, platform: platform === 'instagram' ? 'instagram' : 'facebook', name: other.username || other.name || 'Customer', participantId: other.id || '', updated: c.updated_time, unread: c.unread_count || 0,
      messages: asArray(c.messages).map((m) => ({ id: m.id, text: m.message || '', from: m.from?.username || m.from?.name || '', at: m.created_time, isOwn: m.from?.id === pageId })).sort((a, b) => a.at.localeCompare(b.at)),
    };
  }).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
}
/** sendMessage({ pageId, token, recipientId, text }) → { message_id }. Replies within Meta's 24-hour window. */
export async function sendMessage({ pageId, token: userToken, recipientId, text }) {
  if (!text?.trim()) throw new Error('Write a message first.');
  const token = await pageTokenCached(pageId, userToken);
  return graph(`${pageId}/messages`, { token, method: 'POST', params: { recipient: { id: recipientId }, message: { text }, messaging_type: 'RESPONSE' } }).catch(permissionError);
}

// ---------------------------------------------------------------------------------------------
// Insights. Instagram account metrics come as totals over a window (max 30 days); Facebook Page
// metrics come as daily values that are summed here. Metrics Meta retired in 2025 are left out.
export const IG_INSIGHT_METRICS = ['reach', 'views', 'profile_views', 'website_clicks', 'profile_links_taps', 'accounts_engaged', 'total_interactions', 'likes', 'comments', 'shares', 'saves', 'replies'];
export const FB_INSIGHT_METRICS = ['page_views_total', 'page_media_view', 'page_post_engagements', 'page_daily_follows_unique', 'page_total_actions', 'page_video_views'];
// Meta caps one insights request at 30 days (Instagram total_value) or 93 days (Facebook daily series), and keeps
// two years of history. Longer periods are split into back-to-back windows, newest first, and summed.
const MAX_DAYS = 730;
function windows(days, size) {
  const now = Math.floor(Date.now() / 1000);
  const out = [];
  for (let end = now, left = Math.min(days, MAX_DAYS); left > 0; ) { const n = Math.min(left, size); out.push({ since: end - n * 86400, until: end }); end -= n * 86400; left -= n; }
  return out;
}

/** fetchInstagramInsights(igUserId, token, { days }) → { reach, views, profile_views, website_clicks, …, followers_count, windows } */
export async function fetchInstagramInsights(igUserId, token, { days = 28 } = {}) {
  const wins = windows(days, 30);
  const [prof, ...chunks] = await Promise.all([
    graph(igUserId, { token, params: { fields: 'followers_count,media_count,username' } }),
    ...wins.map((w) => graph(`${igUserId}/insights`, { token, params: { metric: IG_INSIGHT_METRICS.join(','), period: 'day', metric_type: 'total_value', since: w.since, until: w.until } })),
  ]);
  const out = { followers_count: prof.followers_count ?? null, media_count: prof.media_count ?? null, username: prof.username, windows: wins.length };
  for (const ins of chunks) for (const d of asArray(ins)) { const v = d.total_value?.value; if (typeof v === 'number') out[d.name] = (out[d.name] || 0) + v; else out[d.name] ??= null; }
  out.link_taps = (out.website_clicks || 0) + (out.profile_links_taps || 0);
  return out;
}

/** fetchFacebookInsights(pageId, userToken, { days }) → { page_views_total, page_media_view, …, followers_count, series: { metric: [daily] } } */
export async function fetchFacebookInsights(pageId, userToken, { days = 28 } = {}) {
  const token = await pageTokenCached(pageId, userToken);
  const wins = windows(days, 90);
  const [page, ...chunks] = await Promise.all([
    graph(pageId, { token, params: { fields: 'followers_count,fan_count,name' } }),
    ...wins.map((w) => graph(`${pageId}/insights`, { token, params: { metric: FB_INSIGHT_METRICS.join(','), period: 'day', since: w.since, until: w.until } })),
  ]);
  const out = { followers_count: page.followers_count ?? page.fan_count ?? null, name: page.name, series: {}, windows: wins.length };
  for (const ins of [...chunks].reverse()) for (const d of asArray(ins)) { // oldest window first so each series runs in date order
    const vals = (d.values || []).map((v) => (typeof v.value === 'number' ? v.value : 0));
    out.series[d.name] = [...(out.series[d.name] || []), ...vals];
    out[d.name] = (out[d.name] || 0) + vals.reduce((a, b) => a + b, 0);
  }
  return out;
}


// ---------------------------------------------------------------------------------------------
// Calendar overlay: what Meta itself holds for a brand. Facebook exposes posts scheduled in Business
// Suite (scheduled_posts); Instagram has no API for scheduled content, so only published media shows.
const iso = (unixOrIso) => (typeof unixOrIso === 'number' ? new Date(unixOrIso * 1000).toISOString() : new Date(unixOrIso).toISOString());

/** fetchFacebookScheduled(pageId, userToken) → unpublished Page posts with a publish time, soonest first. */
export async function fetchFacebookScheduled(pageId, userToken) {
  const token = await pageTokenCached(pageId, userToken);
  const r = await graph(`${pageId}/scheduled_posts`, { token, params: { fields: 'id,message,scheduled_publish_time,created_time,full_picture,permalink_url', limit: 100 } });
  return asArray(r).filter((p) => p.scheduled_publish_time).map((p) => ({ id: p.id, platform: 'facebook', status: 'scheduled', at: iso(p.scheduled_publish_time), caption: p.message || '', thumb: p.full_picture || '', permalink: p.permalink_url || '' })).sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * fetchMetaCalendar({ igId, pageId, token, maxPages }) → [{ id, platform, status 'scheduled' | 'posted', at, caption, thumb, permalink }]
 * Every published post on both platforms (up to maxPages × 100 each, newest first) plus any API-visible scheduled Facebook post.
 */
export async function fetchMetaCalendar({ igId, pageId, token, maxPages = 5 }) {
  const [sched, fb, ig] = await Promise.all([
    pageId ? fetchFacebookScheduled(pageId, token).catch(() => []) : [],
    pageId ? (async () => { const t = await pageTokenCached(pageId, token); const r = await graph(`${pageId}/posts`, { token: t, params: { fields: 'id,message,created_time,full_picture,permalink_url', limit: 100 } }); return allPages(r, { maxPages }); })().catch(() => []) : [],
    igId ? graph(`${igId}/media`, { token, params: { fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp', limit: 100 } }).then((r) => allPages(r, { maxPages })).catch(() => []) : [],
  ]);
  return [
    ...sched,
    ...fb.map((p) => ({ id: p.id, platform: 'facebook', status: 'posted', at: iso(p.created_time), caption: p.message || '', thumb: p.full_picture || '', permalink: p.permalink_url || '' })),
    ...ig.map((m) => ({ id: m.id, platform: 'instagram', status: 'posted', at: iso(m.timestamp), caption: m.caption || '', thumb: m.thumbnail_url || m.media_url || '', permalink: m.permalink || '', mediaType: m.media_type })),
  ].sort((a, b) => a.at.localeCompare(b.at));
}

