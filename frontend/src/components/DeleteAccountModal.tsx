import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';

/**
 * DEC-02b: modal "Xoá vĩnh viễn tài khoản" — 2 bước.
 * Bước 1 giải thích sẽ xoá gì và không hoàn tác được.
 * Bước 2 người dùng gõ lại "XOÁ" (hoặc email tài khoản); nút đỏ chỉ bật khi khớp.
 * Kiểm tra cuối cùng do máy chủ làm (`POST /api/user/account/erase`); ở đây chỉ để chặn bấm nhầm.
 */

/** Đúng 3 chữ máy chủ nhận (`AccountErasureService.isConfirmed`: NFC + chữ hoa). */
const CONFIRM_WORDS = ['XOÁ', 'XÓA', 'XOA'];

function isEraseConfirmation(input: string, email?: string | null): boolean {
  const v = input.trim();
  if (!v) return false;
  if (CONFIRM_WORDS.includes(v.normalize('NFC').toUpperCase())) return true;
  return !!email && v.toLowerCase() === email.trim().toLowerCase();
}

const ERASED_ITEMS = [
  'Hồ sơ cơ thể, hồ sơ sức khoẻ và mọi lần cân, số đo',
  'Nhật ký tập luyện và nhật ký ăn uống',
  'Kế hoạch tập, thực đơn và tủ lạnh',
  'Thử thách đã tham gia, điểm thưởng, quà đã đổi và thông báo',
  'Lịch sử trò chuyện với AI Coach lưu trên thiết bị này',
];

interface Props {
  open: boolean;
  email?: string | null;
  onClose: () => void;
  /** Gửi yêu cầu xoá. Trả { ok, message } giống các hàm tài khoản khác trong userService. */
  onConfirm: (confirmation: string) => Promise<{ ok: boolean; message?: string }>;
  /** Gọi sau khi máy chủ đã xoá xong (đăng xuất + điều hướng); modal giữ "Đang xoá…" tới khi xong. */
  onErased: () => void | Promise<void>;
}

export function DeleteAccountModal({ open, email, onClose, onConfirm, onErased }: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Mỗi lần mở lại thì về bước 1, xoá chữ đã gõ.
  useEffect(() => {
    if (open) { setStep(1); setText(''); setError(null); setBusy(false); busyRef.current = false; }
  }, [open]);

  // Esc đóng, Tab không thoát ra trang nền, khoá cuộn nền, đóng thì trả focus về nút đã mở modal.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyRef.current) { onClose(); return; }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])'));
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (!dialogRef.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    if (step === 2) inputRef.current?.focus({ preventScroll: true });
    else closeRef.current?.focus({ preventScroll: true });
  }, [open, step]);

  if (!open) return null;

  const matches = isEraseConfirmation(text, email);

  const submit = async () => {
    if (!matches || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    let res: { ok: boolean; message?: string };
    try {
      res = await onConfirm(text.trim());
    } catch {
      res = { ok: false };
    }
    if (res.ok) {
      // Giữ "Đang xoá…" và khoá modal tới khi đăng xuất + điều hướng xong.
      try { await onErased(); } catch { /* onErased tự xử lý */ }
      return;
    }
    busyRef.current = false;
    setBusy(false);
    setError(res.message || 'Chưa xoá được tài khoản. Kiểm tra kết nối mạng rồi thử lại.');
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4"
      onClick={() => { if (!busyRef.current) onClose(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="erase-account-title"
        aria-describedby="erase-account-desc"
        className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[24px] sm:rounded-[20px] bg-white p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Đóng"
          className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 pr-12">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-red-50 text-red-500">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <h2 id="erase-account-title" className="text-base font-bold text-slate-900">Xoá vĩnh viễn tài khoản</h2>
            <p className="text-xs text-slate-400">Bước {step}/2</p>
          </div>
        </div>

        {step === 1 ? (
          <div className="mt-4 space-y-3">
            <p id="erase-account-desc" className="text-sm text-slate-600">
              Viway sẽ xoá hẳn tài khoản và các dữ liệu dưới đây. <strong className="text-red-600">Không hoàn tác được</strong>, kể cả khi liên hệ hỗ trợ.
            </p>
            <ul className="space-y-1.5 rounded-xl bg-red-50 p-3 text-sm text-slate-700">
              {ERASED_ITEMS.map(item => (
                <li key={item} className="flex gap-2">
                  <Trash2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-500">
              Bản ghi thanh toán được giữ ở dạng ẩn danh (không còn tên, email) để đối soát kế toán.
              Ảnh/video bài nộp thử thách đã tải lên chưa được xoá tự động — liên hệ hỗ trợ nếu cần xoá.
              Nếu chỉ muốn tạm nghỉ, hãy chọn “Vô hiệu hoá tài khoản” — dữ liệu được giữ lại.
            </p>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-100 text-sm font-bold text-slate-600 hover:bg-slate-200"
              >
                Giữ tài khoản
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[44px] flex-1 rounded-xl border border-red-200 bg-red-50 text-sm font-bold text-red-600 hover:bg-red-100"
              >
                Tôi hiểu, tiếp tục
              </button>
            </div>
          </div>
        ) : (
          <form
            className="mt-4 space-y-3"
            onSubmit={e => { e.preventDefault(); void submit(); }}
          >
            <label htmlFor="erase-account-input" id="erase-account-desc" className="block text-sm text-slate-600">
              Gõ chữ <strong className="text-slate-900">XOÁ</strong>
              {email ? <> hoặc email <strong className="break-all text-slate-900">{email}</strong></> : null} để xác nhận.
            </label>
            <input
              ref={inputRef}
              id="erase-account-input"
              value={text}
              onChange={e => { setText(e.target.value); setError(null); }}
              disabled={busy}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={200}
              aria-invalid={!!error}
              aria-describedby={error ? 'erase-account-error' : undefined}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-900 outline-none focus:border-red-400"
              placeholder="XOÁ"
            />
            {error && (
              <p id="erase-account-error" role="alert" className="text-sm text-red-600">{error}</p>
            )}
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
              <button
                type="button"
                onClick={() => { setStep(1); setError(null); }}
                disabled={busy}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-100 text-sm font-bold text-slate-600 hover:bg-slate-200 disabled:opacity-40"
              >
                Quay lại
              </button>
              <button
                type="submit"
                disabled={!matches || busy}
                className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40 flex items-center justify-center gap-2"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                {busy ? 'Đang xoá…' : 'Xoá vĩnh viễn'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default DeleteAccountModal;
