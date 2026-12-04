// Where a creative's bytes go. Thumbnail + local cache always; the full file goes to Cloudinary
// when it is configured (public URL, needed for Meta publishing), otherwise to Firebase Storage.
import { assetStore } from './assetStore.js';
import { mediaConfig, cloudinaryReady, uploadToCloudinary } from './cloudinary.js';

/**
 * saveCreative(id, { blob, thumb, name, type }, state, { brandId })
 * → { fileUrl, cloudinary, error? } to spread into the asset record.
 */
export async function saveCreative(id, record, state, { brandId } = {}) {
  const cfg = mediaConfig(state);
  const useCloudinary = cloudinaryReady(cfg);
  await assetStore.put(id, record, { skipFile: useCloudinary });
  if (!useCloudinary) return { fileUrl: '', cloudinary: null };
  try {
    const up = await uploadToCloudinary(cfg, record.blob, { folder: [cfg.folder, brandId].filter(Boolean).join('/'), publicId: id, tags: brandId ? [brandId] : [] });
    return { fileUrl: up.url, cloudinary: { publicId: up.publicId, resourceType: up.resourceType, bytes: up.bytes, width: up.width, height: up.height, format: up.format } };
  } catch (e) {
    console.warn('Cloudinary upload failed; keeping the full file in Firebase instead', e);
    assetStore.pushLocal([id]);
    return { fileUrl: '', cloudinary: null, error: e.message };
  }
}

/**
 * hostCreative(asset, state) → { fileUrl, cloudinary } for a creative that is only stored locally/Firebase.
 * Used right before publishing: Meta needs a public URL. Throws when Cloudinary is not set up or the file is missing.
 */
export async function hostCreative(asset, state) {
  if (asset.fileUrl && /^https?:\/\//.test(asset.fileUrl)) return { fileUrl: asset.fileUrl, cloudinary: asset.cloudinary || null };
  const cfg = mediaConfig(state);
  if (!cloudinaryReady(cfg)) throw new Error('Cloudinary is not connected (Settings → Media hosting), so this creative has no public URL for Meta.');
  const rec = await assetStore.get(asset.id);
  if (!rec?.blob) throw new Error(`The file for "${asset.name}" is not on this device. Open it in Creatives first so it downloads, then try again.`);
  const up = await uploadToCloudinary(cfg, rec.blob, { folder: [cfg.folder, asset.brandId].filter(Boolean).join('/'), publicId: asset.id, tags: asset.brandId ? [asset.brandId] : [] });
  return { fileUrl: up.url, cloudinary: { publicId: up.publicId, resourceType: up.resourceType, bytes: up.bytes, width: up.width, height: up.height, format: up.format } };
}
