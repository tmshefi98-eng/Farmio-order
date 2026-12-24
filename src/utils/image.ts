export interface CompressOptions {
  maxDimension?: number;
  quality?: number;
  /** Light contrast boost to make faint pen/pencil handwriting clearer for OCR */
  enhanceContrast?: boolean;
}

export function compressImageFile(file: File, options: CompressOptions = {}): Promise<string> {
  const maxDimension = options.maxDimension ?? 1024;
  const quality = options.quality ?? 0.74;
  const enhanceContrast = options.enhanceContrast ?? false;

  return new Promise((resolve, reject) => {
    if (file.type && !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPEG, PNG, or WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file could not be loaded as an image.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height / width) * maxDimension);
            width = maxDimension;
          } else {
            width = Math.round((width / height) * maxDimension);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        if (enhanceContrast) {
          ctx.filter = 'contrast(1.14) brightness(1.03)';
        }
        ctx.drawImage(img, 0, 0, width, height);
        ctx.filter = 'none';
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(reader.result as string);
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
