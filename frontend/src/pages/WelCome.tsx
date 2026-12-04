import { ArrowRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import Logo from '../components/Logo';
import { useNavigate } from 'react-router-dom';
import { useAuthContext } from '../context/AuthContext';
import { userService } from '../services/userService';

type ProfileCheck = 'checking' | 'ready' | 'error';

export default function Welcome() {
  const navigate = useNavigate();
  const { user, logout } = useAuthContext();
  const userName = user?.fullName || 'bạn';
  const [leaving, setLeaving] = useState(false);
  const [check, setCheck] = useState<ProfileCheck>('checking');

  // Chỉ báo "đã sẵn sàng" khi hồ sơ thật sự đã lưu (QA-04). Chưa có hồ sơ (vào
  // thẳng URL, hoặc từ /assessment thiếu dữ liệu) → về onboarding. Lỗi tải thì
  // hiện lỗi + "Thử lại", không khẳng định gì về kế hoạch.
  const checkRun = useRef(0);
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const userId = user?.id;
  const userRole = user?.role;
  const checkProfile = useCallback(async () => {
    if (userId == null) return;
    if (userRole === 'ADMIN') {
      setCheck('ready');
      return;
    }
    const run = ++checkRun.current;
    setCheck('checking');
    let result: Awaited<ReturnType<typeof userService.loadBodyProfile>>;
    try {
      result = await userService.loadBodyProfile();
    } catch (e) {
      console.error('Không tải được hồ sơ:', e);
      result = { status: 'error' };
    }
    if (run !== checkRun.current) return; // đã có lần kiểm tra mới hơn / đã rời trang
    if (result.status === 'error') {
      setCheck('error');
      return;
    }
    const p = result.status === 'ok' ? result.profile : null;
    if (!(p && p.height && p.weight && p.age)) {
      navigateRef.current('/onboarding', { replace: true });
      return;
    }
    setCheck('ready');
  }, [userId, userRole]);

  useEffect(() => {
    const runRef = checkRun;
    checkProfile();
    return () => {
      runRef.current++;
    };
  }, [checkProfile]);

  // Chuyển mượt từ "thế giới tối" (onboarding/welcome) sang app nền sáng:
  // phủ dần sang trắng rồi mới đổi route, tránh cú nhảy tối→sáng giật mắt.
  const enterApp = () => {
    setLeaving(true);
    setTimeout(() => navigate('/dashboard'), 450);
  };

  return (
    <div className="min-h-screen bg-obsidian flex items-center justify-center relative overflow-hidden font-inter px-6">
      {/* BG glows */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(0,122,255,0.08) 0%, transparent 70%)' }} />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(212,255,0,0.06) 0%, transparent 70%)' }} />

      <div className="w-full max-w-xl relative z-10 animate-fade-in text-center">
        <div className="flex justify-center mb-12">
          <Logo size={44} wordmarkClass="text-2xl" dark />
        </div>

        {check === 'checking' && (
          <div role="status" aria-live="polite" className="space-y-6">
            <div className="relative w-14 h-14 mx-auto" aria-hidden="true">
              <div className="absolute inset-0 border-4 border-lime/20 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-lime rounded-full border-t-transparent animate-spin"></div>
            </div>
            <p className="text-neutral-400 text-sm">Đang kiểm tra hồ sơ của bạn…</p>
          </div>
        )}

        {check === 'error' && (
          <div role="alert" className="mx-auto w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <h1 className="text-white font-bold font-grotesk text-lg">Chưa kiểm tra được hồ sơ</h1>
            <p className="text-neutral-400 text-sm leading-relaxed">
              Không kết nối được máy chủ hoặc máy chủ đang gặp sự cố, nên chưa xác nhận được hồ sơ của bạn đã lưu. Vui lòng thử lại.
            </p>
            <button
              type="button"
              onClick={() => checkProfile()}
              className="w-full min-h-[44px] rounded-xl bg-lime text-black font-bold text-sm transition hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-obsidian"
            >
              Thử lại
            </button>
            <button
              type="button"
              onClick={() => { logout().catch(() => undefined); }}
              className="w-full min-h-[44px] rounded-xl border border-white/10 text-neutral-300 font-semibold text-sm transition hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              Đăng xuất
            </button>
          </div>
        )}

        {check === 'ready' && (
          <>
            <h1 className="font-grotesk font-bold text-4xl sm:text-6xl text-white mb-8 leading-tight">
              Chào <span className="text-gradient-lime">{userName}</span>,<br />
              Hành trình của bạn đã sẵn sàng
            </h1>
            <p className="text-neutral-300 text-lg leading-relaxed mb-12">
              Kế hoạch tập luyện, dinh dưỡng và AI Coach của bạn đã được chuẩn bị. Vào trang chính để bắt đầu.
            </p>

            <button
              onClick={enterApp}
              disabled={leaving}
              className="btn-lime px-10 py-4 text-base font-grotesk font-bold inline-flex items-center gap-2 shadow-lg shadow-lime/30 disabled:opacity-70"
            >
              Vào trang chính <ArrowRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Lớp phủ chuyển cảnh tối → sáng */}
      <div
        className={`fixed inset-0 z-50 bg-[#f4f6f2] pointer-events-none transition-opacity duration-[450ms] ease-out ${leaving ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}
