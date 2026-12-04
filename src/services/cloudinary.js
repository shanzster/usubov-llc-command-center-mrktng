// Cloudinary uploads from the browser. Needs only the cloud name and an UNSIGNED upload preset,
// both of which are public by design. The API secret never belongs in this app: anything that
// needs it (deleting after a post goes out) runs on the server side.
// Defaults for this workspace (cloud name and an unsigned preset are public, not secrets). Settings → Media hosting overrides them.
export const DEFAULT_MEDIA = { cloudName: 'jfipwfc0', uploadPreset: 'usubov-llc', folder: 'command-center' };
export const mediaConfig = (state) => ({ ...DEFAULT_MEDIA, ...(state?.media || {}) });
export const cloudinaryReady = (cfg) => !!(cfg?.cloudName && cfg?.uploadPreset);

export async function uploadToCloudinary(cfg, file, { folder, publicId, tags } = {}) {
  if (!cloudinaryReady(cfg)) throw new Error('Cloudinary is not configured (Settings → Media hosting).');
  const fd = new FormData();
  fd.append('file', file);
  fd.append('upload_preset', cfg.uploadPreset);
  if (folder) fd.append('folder', folder);
  if (publicId) fd.append('public_id', publicId);
  if (tags?.length) fd.append('tags', tags.join(','));
  const r = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/auto/upload`, { method: 'POST', body: fd, signal: AbortSignal.timeout(120000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `Cloudinary answered HTTP ${r.status}`);
  return { url: j.secure_url, publicId: j.public_id, resourceType: j.resource_type, bytes: j.bytes, width: j.width, height: j.height, format: j.format };
}

/** Tiny PNG for the connection test. */
export function testImage() {
  const c = document.createElement('canvas'); c.width = 2; c.height = 2;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#257de0'; ctx.fillRect(0, 0, 2, 2);
  return new Promise((resolve) => c.toBlob((b) => resolve(new File([b], 'connection-test.png', { type: 'image/png' })), 'image/png'));
}
