// Lỗi từ máy chủ có thể là chữ kỹ thuật tiếng Anh kèm địa chỉ nội bộ (QA-11), VD:
// "Hybrid meal generation failed: I/O error on POST request for http://localhost:8001/…".
// Chỉ hiện nguyên văn khi là câu tiếng Việt sạch (VD: báo hết lượt AI); còn lại dùng câu chung.
const VI_CHARS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const TECHNICAL = /https?:|localhost|exception|i\/o|error|failed|[{}]/i;

export const AI_BUSY_MESSAGE = 'Trợ lý AI đang bận hoặc mất kết nối. Bạn thử lại sau ít phút nhé.';

export function friendlyError(raw: string | undefined | null, fallback: string = AI_BUSY_MESSAGE): string {
  if (raw && VI_CHARS.test(raw) && !TECHNICAL.test(raw) && raw.length <= 200) return raw;
  return fallback;
}
