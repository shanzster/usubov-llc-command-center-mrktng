import { useEffect, useState } from 'react';
import { thumbUrl } from '../services/assetStore.js';

/** Resolves an asset's preview URL (inline legacy data URL or IndexedDB blob). */
export function useThumb(asset) {
  const [url, setUrl] = useState(asset?.thumb || null);
  useEffect(() => {
    let alive = true;
    if (!asset) return;
    if (asset.thumb) { setUrl(asset.thumb); return; }
    if (!asset.stored) { setUrl(null); return; }
    thumbUrl(asset.id).then((u) => alive && setUrl(u));
    return () => { alive = false; };
  }, [asset]);
  return url;
}
