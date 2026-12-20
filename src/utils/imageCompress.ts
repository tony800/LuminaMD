const MAX_DIMENSION = 1600;
const SIZE_THRESHOLD_BYTES = 350 * 1024; // 350KB

export async function compressImageIfNeeded(file: File): Promise<File> {
  // Never compress SVG or GIF (preserve vector / animation)
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return file;
  }
  if (!file.type.startsWith('image/')) {
    return file;
  }

  return new Promise<File>((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      const { naturalWidth: w, naturalHeight: h } = img;
      const needsResize = w > MAX_DIMENSION || h > MAX_DIMENSION;
      const needsCompress = file.size > SIZE_THRESHOLD_BYTES;

      if (!needsResize && !needsCompress) {
        resolve(file);
        return;
      }

      let targetW = w;
      let targetH = h;
      if (needsResize) {
        const ratio = Math.min(MAX_DIMENSION / w, MAX_DIMENSION / h);
        targetW = Math.round(w * ratio);
        targetH = Math.round(h * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, targetW, targetH);
      const outType = file.type === 'image/png' ? 'image/webp' : file.type;
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const ext = outType === 'image/webp' ? 'webp' : 'jpg';
          const base = (file.name || 'image').replace(/\.[^.]+$/, '');
          resolve(new File([blob], `${base}.${ext}`, { type: outType }));
        },
        outType,
        0.85
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}
