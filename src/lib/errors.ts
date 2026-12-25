/** Đổi lỗi kỹ thuật (tiếng Anh) thành câu người chơi hiểu và biết phải làm gì. */
export function friendlyError(message: string): string {
  if (/row-level security|permission denied|jwt|unauthorized|not authenticated/i.test(message)) {
    return 'Phiên đăng nhập có vấn đề. Hãy đăng xuất, đăng nhập lại rồi nộp tiếp.';
  }
  if (/fetch|network|abort|timeout|load failed/i.test(message)) {
    return 'Mạng đang yếu, chưa gửi được. Hãy ra chỗ sóng tốt hơn rồi bấm nộp lại.';
  }
  return 'Máy chủ đang bận, chưa nhận được bài. Đợi một chút rồi bấm nộp lại.';
}
