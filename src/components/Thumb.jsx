import { useThumb } from '../hooks/useThumb.js';

/** Image/video preview for an asset, resolved from inline data or IndexedDB. */
export default function Thumb({ asset, alt = '', style, fallback }) {
  const url = useThumb(asset);
  if (url) return <img src={url} alt={alt} style={style} loading="lazy" />;
  return <span style={{ fontSize: 22, color: 'var(--text-3)' }}>{fallback ?? (asset?.type === 'video' ? '▶' : asset?.type === 'link' ? '↗' : '◻')}</span>;
}
