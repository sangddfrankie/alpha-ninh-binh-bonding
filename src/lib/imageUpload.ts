import { supabase } from './supabase';

const BUCKET_NAME = 'bonding-photos';
const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.78;

/**
 * Nén ảnh trực tiếp trên trình duyệt điện thoại (max 1280px, JPEG 78%)
 * -> Giảm từ 4-8MB xuống chỉ ~120-250KB, tải lên cực nhanh kể cả khi sóng 4G yếu ở Ninh Bình.
 */
export async function compressImageFile(file: File): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải định dạng ảnh hợp lệ.'));
      img.onload = () => {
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
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Tải ảnh đã nén lên Supabase Storage (`bonding-photos`).
 * Nếu đang ở chế độ Demo / chưa chạy SQL Storage -> fallback êm ái về dataUrl local.
 */
export async function uploadTeamSpotPhoto(
  file: File,
  teamId: string,
  spotId: number,
  useSupabase: boolean
): Promise<string> {
  const { blob, dataUrl } = await compressImageFile(file);

  if (!useSupabase || !supabase) {
    return dataUrl;
  }

  const fileName = `${teamId}/spot-${spotId}-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET_NAME).upload(fileName, blob, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    throw new Error(`Không thể tải ảnh lên máy chủ: ${error.message}`);
  }

  const { data: pub } = supabase.storage.from(BUCKET_NAME).getPublicUrl(fileName);
  return pub.publicUrl;
}
