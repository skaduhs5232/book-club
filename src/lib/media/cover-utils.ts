/**
 * Compresses an uploaded image file in the browser into a lightweight WebP data URL
 * (max 280x420, <= ~35KB) so clubs can store custom book/club covers directly in
 * Cloud Firestore without needing a paid Firebase Storage (Blaze) bucket.
 */
export async function compressImageToWebpDataUrl(
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; quality?: number }
): Promise<string> {
  const maxWidth = options?.maxWidth ?? 280;
  const maxHeight = options?.maxHeight ?? 420;
  const quality = options?.quality ?? 0.78;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo de imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Formato de imagem inválido."));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Contexto gráfico indisponível no navegador."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL("image/webp", quality);
        if (dataUrl.length > 55_000) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.62);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
