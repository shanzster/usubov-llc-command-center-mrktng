// Hard rules the app enforces (see spec, Part 3).

export function normalizeCaption(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Returns the conflicting post if this caption is already used by another brand. */
export function findCaptionReuse(posts, caption, brandId, excludePostId) {
  const norm = normalizeCaption(caption);
  if (norm.length < 20) return null; // ignore trivially short captions
  return posts.find((p) => p.id !== excludePostId && p.brandId !== brandId && normalizeCaption(p.caption) === norm) || null;
}

/** Returns asset ids that do not belong to the post's brand. */
export function foreignAssets(assets, assetIds, brandId) {
  return assetIds.filter((id) => {
    const a = assets.find((x) => x.id === id);
    return a && a.brandId !== brandId;
  });
}

/** Returns an asset under another brand with the same file hash. */
export function findDuplicateAsset(assets, hash, brandId) {
  if (!hash) return null;
  return assets.find((a) => a.hash === hash && a.brandId !== brandId) || null;
}

/** Looks for things that resemble stored secrets. */
export function looksLikeCredential(text) {
  return /(password|passwd|pwd)\s*[:=]/i.test(text || '') || /\b[A-Za-z0-9!@#$%^&*]{12,}\b.*\b(pass|pw)\b/i.test(text || '');
}

export const PRE_PUBLISH_CHECKS = [
  { key: 'brand', label: 'Correct brand selected' },
  { key: 'original', label: 'Caption is original (not reused from another brand)' },
  { key: 'noCross', label: 'No cross-brand content, links, or mentions' },
  { key: 'noClaims', label: 'No false claims' },
  { key: 'noScarcity', label: 'No fake scarcity or fake reviews' },
  { key: 'currencySpelling', label: 'Correct currency and spelling for this market' },
];

export function checklistComplete(checklist) {
  return PRE_PUBLISH_CHECKS.every((c) => checklist && checklist[c.key]);
}

export const STORE_HEALTH_CHECKS = [
  { key: 'policies', label: 'Policies (privacy, terms, refund) are present and accurate' },
  { key: 'contact', label: 'Contact page with real contact details' },
  { key: 'about', label: 'About page tells the brand story' },
  { key: 'shipping', label: 'Shipping and returns pages match reality' },
  { key: 'social', label: 'Active social presence linked from the store' },
];
