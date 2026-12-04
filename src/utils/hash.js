export async function hashFile(file) {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Returns a JPEG Blob thumbnail (or null for non-images). Videos get a first-frame poster. */
export function makeThumbnail(file, max = 480) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const done = (canvas) => { URL.revokeObjectURL(url); if (canvas) canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82); else resolve(null); };
    const draw = (src, w, h) => {
      const scale = Math.min(1, max / Math.max(w, h));
      const c = document.createElement('canvas');
      c.width = Math.round(w * scale); c.height = Math.round(h * scale);
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      return c;
    };
    if (file.type.startsWith('image/')) {
      const img = new Image();
      img.onload = () => done(draw(img, img.width, img.height));
      img.onerror = () => done(null);
      img.src = url;
    } else if (file.type.startsWith('video/')) {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onloadeddata = () => { v.currentTime = Math.min(0.5, v.duration || 0); };
      v.onseeked = () => done(draw(v, v.videoWidth, v.videoHeight));
      v.onerror = () => done(null);
      v.src = url;
    } else done(null);
  });
}
