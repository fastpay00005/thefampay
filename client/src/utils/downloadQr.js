export async function downloadQrImage(qrUrl, fileName = 'fampay-qr.png') {
  if (!qrUrl) return false;

  const triggerBlobDownload = (blob) => {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 2500);
  };

  try {
    let sourceBlob;
    if (qrUrl.startsWith('data:')) {
      const res = await fetch(qrUrl);
      sourceBlob = await res.blob();
    } else {
      const res = await fetch(qrUrl, { mode: 'cors', cache: 'no-store' });
      if (!res.ok) throw new Error('Fetch failed');
      sourceBlob = await res.blob();
    }

    // Render onto a padded white-background PNG canvas so QR scanners read it cleanly
    const imgUrl = URL.createObjectURL(sourceBlob);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imgUrl;
      });
      const pad = 28;
      const size = Math.max(img.naturalWidth || 240, img.naturalHeight || 240, 240);
      const canvas = document.createElement('canvas');
      canvas.width = size + pad * 2;
      canvas.height = size + pad * 2;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, pad, pad, size, size);

      const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (pngBlob) {
        triggerBlobDownload(pngBlob);
        return true;
      }
    } finally {
      URL.revokeObjectURL(imgUrl);
    }

    triggerBlobDownload(sourceBlob);
    return true;
  } catch {
    // Fallback: open in new tab if remote host blocks CORS
    const link = document.createElement('a');
    link.href = qrUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  }
}

