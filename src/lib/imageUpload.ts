import { friendlyError } from './errors';
import { supabase } from './supabase';

const BUCKET_NAME = 'bonding-photos';
const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.78;
const MAX_RAW_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

/**
 * Nén ảnh trực tiếp trên trình duyệt điện thoại (max 1280px, JPEG 78%)
 * -> Giảm từ 4-8MB xuống chỉ ~120-250KB, tải lên cực nhanh kể cả khi sóng 4G yếu ở Ninh Bình.
 */
export async function compressImageFile(file: File): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    // Object URL tốn ít bộ nhớ hơn base64 (ảnh 48MP từ điện thoại đời mới).
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Tệp ảnh không tương thích để nén trên trình duyệt.'));
    };
    img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        let { width, height } = img;
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          if (width >= height) {
            height = Math.round((height * MAX_DIMENSION) / width);
            width = MAX_DIMENSION;
          } else {
            width = Math.round((width * MAX_DIMENSION) / height);
            height = MAX_DIMENSION;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ nén ảnh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Lỗi khi nén ảnh.'));
              return;
            }
            resolve({ blob, dataUrl });
          },
          'image/jpeg',
          JPEG_QUALITY
        );
    };
    img.src = objectUrl;
  });
}

/**
 * Tải ảnh đã nén lên Supabase Storage (`bonding-photos`).
 * Nếu trình duyệt mobile không nén được (ví dụ HEIC), tự fallback tải file gốc nếu <= 5MB.
 */
export async function uploadTeamSpotPhoto(
  file: File,
  teamId: string,
  spotId: number,
  useSupabase: boolean
): Promise<string> {
  let uploadBlob: Blob = file;
  let contentType = file.type || 'image/jpeg';
  let ext = 'jpg';
  let fallbackDataUrl = '';

  try {
    const compressed = await compressImageFile(file);
    uploadBlob = compressed.blob;
    contentType = 'image/jpeg';
    ext = 'jpg';
    fallbackDataUrl = compressed.dataUrl;
  } catch {
    // Fallback sang file gốc nếu <= 5MB
    if (file.size > MAX_RAW_UPLOAD_BYTES) {
      throw new Error('Ảnh quá lớn (>5MB) và trình duyệt không nén được. Vui lòng chọn ảnh nhẹ hơn hoặc chụp lại.');
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
      throw new Error('Định dạng ảnh này (vd HEIC) chưa được hỗ trợ. Hãy chụp màn hình ảnh rồi chọn lại.');
    }
    ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) ext = 'jpg';
  }

  if (!useSupabase || !supabase) {
    if (fallbackDataUrl) return fallbackDataUrl;
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('Không thể đọc ảnh.'));
      r.readAsDataURL(file);
    });
  }

  const fileName = `${teamId}/spot-${spotId}-${Date.now()}.${ext}`;
  let timer = 0;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(
      () => reject(new Error('Mạng quá yếu, chưa tải được ảnh. Hãy ra chỗ sóng tốt hơn rồi bấm nộp lại.')),
      60000
    );
  });
  const { error } = await Promise.race([
    supabase.storage.from(BUCKET_NAME).upload(fileName, uploadBlob, {
      contentType,
      cacheControl: '31536000',
      upsert: false,
    }),
    timeout,
  ]).finally(() => window.clearTimeout(timer));

  if (error) {
    throw new Error(friendlyError(error.message));
  }

  const { data: pub } = supabase.storage.from(BUCKET_NAME).getPublicUrl(fileName);
  return pub.publicUrl;
}
