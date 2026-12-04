import { useEffect } from 'react';
import { useMetaIds, useMetaData } from '../hooks/useMeta.js';
import { fetchMetaCalendar } from '../services/meta.js';

/** Invisible: loads what Meta holds for one brand (scheduled Facebook posts + published posts) and reports it upward. */
export default function MetaCalendarLoader({ brand, onData }) {
  const ids = useMetaIds(brand.id);
  const key = ids.ready ? `metacal:${brand.id}:${ids.igId}:${ids.pageId}` : '';
  const q = useMetaData(key, () => fetchMetaCalendar({ igId: ids.igId, pageId: ids.pageId, token: ids.token }), { enabled: !!key, ttl: 5 * 60 * 1000 });
  useEffect(() => {
    if (!ids.ready && !ids.error) return;
    if (ids.error) { onData(brand.id, [], false, ids.error); return; }
    if (!q.data) { onData(brand.id, [], q.loading, q.error); return; }
    onData(brand.id, q.data.map((m) => ({
      id: `meta_${m.id}`, metaId: m.id, brandId: brand.id, platform: m.platform, status: m.status, scheduledAt: m.at, postedAt: m.status === 'posted' ? m.at : null,
      caption: m.caption, assetIds: [], checklist: {}, metrics: {}, format: m.mediaType === 'VIDEO' ? 'reel' : m.mediaType === 'CAROUSEL_ALBUM' ? 'carousel' : 'image',
      meta: { permalink: m.permalink, thumb: m.thumb, scheduled: m.status === 'scheduled' },
    })), q.loading, q.error);
  }, [q.data, q.loading, q.error, ids.ready, ids.error, brand.id, onData]);
  return null;
}
