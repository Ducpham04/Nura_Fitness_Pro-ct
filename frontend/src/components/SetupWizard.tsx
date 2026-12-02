import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  DollarSign, Package, ArrowRight, Check, Minus, Plus,
  Brain, Sparkles, Loader2, Activity, Calendar, X, AlertTriangle, RotateCcw
} from 'lucide-react';
import { userService } from '../services/userService';
import FoodInventoryPicker, { SelectedFoodInventoryItem } from './FoodInventoryPicker';

interface Props {
  userId: number;
  userName: string;
  onComplete: (targetTab?: string) => void;
  /** Đóng wizard khi chưa tạo được gì (không cần tải lại trang). */
  onClose: () => void;
}

type Phase = 'intro' | 'budget' | 'inventory' | 'generating' | 'mealSuccess' | 'workout' | 'success';

// Lỗi từ máy chủ có thể là chữ kỹ thuật tiếng Anh kèm địa chỉ nội bộ (QA-11).
// Chỉ hiện nguyên văn khi là câu tiếng Việt sạch (VD: hết lượt AI); còn lại dùng câu chung.
const VI_CHARS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const TECHNICAL = /https?:|localhost|exception|i\/o|error|failed|\{|\}/i;
function friendlyError(raw: string | undefined, fallback: string): string {
  if (raw && VI_CHARS.test(raw) && !TECHNICAL.test(raw) && raw.length <= 200) return raw;
  return fallback;
}

const AI_BUSY = 'Trợ lý AI đang bận hoặc mất kết nối. Bạn thử lại sau ít phút nhé.';

function ErrorBox({ message, onRetry, onLater, retrying }: { message: string; onRetry: () => void; onLater: () => void; retrying: boolean }) {
  return (
    <div role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 p-4 text-left">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" aria-hidden="true" />
        <p className="text-sm leading-relaxed text-red-100">{message}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={onRetry} disabled={retrying}
          className="btn-lime flex min-h-[44px] flex-1 items-center justify-center gap-2 px-4 font-grotesk font-bold disabled:cursor-not-allowed disabled:opacity-50">
          {retrying ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <RotateCcw className="h-5 w-5" aria-hidden="true" />}
          Thử lại
        </button>
        <button type="button" onClick={onLater}
          className="glass min-h-[44px] flex-1 rounded-2xl px-4 font-bold text-neutral-300 transition-all hover:text-white">
          Để sau
        </button>
      </div>
    </div>
  );
}

/** Khung chung cho mọi bước: nền mờ, nút đóng (X) 44 px, Esc để đóng, bấm nền để đóng khi không bận. */
function Shell({ children, onClose, busy, className, step }: { children: ReactNode; onClose: () => void; busy: boolean; className: string; step: string }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // Mỗi lần đổi bước, nút vừa bấm biến mất → đưa focus về nút Đóng để bàn phím/trình đọc màn hình không bị lạc.
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, [step]);
  // Khoá cuộn trang phía sau khi wizard mở (mobile).
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Thiết lập kế hoạch">
      <div className="absolute inset-0 bg-obsidian/80 backdrop-blur-md" onClick={busy ? undefined : onClose} aria-hidden="true" />
      {/* Nút Đóng nằm ngoài vùng cuộn nên không bị cuộn khuất ở bước có danh sách dài */}
      <div className={`relative flex max-h-[90vh] flex-col overflow-hidden ${className}`}>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng"
          className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-lime">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

const AI_TIMEOUT_MS = 90_000;
/** Request AI treo thì sau 90 giây coi như lỗi, không để spinner quay mãi. */
function withTimeout<T>(p: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('timeout')), AI_TIMEOUT_MS);
    p.then((v) => { window.clearTimeout(t); resolve(v); }, (e) => { window.clearTimeout(t); reject(e); });
  });
}

const itemKey = (i: SelectedFoodInventoryItem) => `${i.foodId ?? ''}|${i.name}`;

export default function SetupWizard({ userId, userName, onComplete, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>('intro');
  const [budget, setBudget] = useState(80000);
  const [items, setItems] = useState<SelectedFoodInventoryItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [nutritionError, setNutritionError] = useState<string | null>(null);
  const [workoutError, setWorkoutError] = useState<string | null>(null);
  // Ngân sách/món đã lưu thành công → "Thử lại" không lưu lần hai (tránh cộng trùng vào tủ lạnh).
  const [savedBudget, setSavedBudget] = useState<number | null>(null);
  const [savedInventory, setSavedInventory] = useState<string[]>([]);

  // Đã tạo được thực đơn thì đóng = hoàn tất (trang chủ tải lại dữ liệu); chưa thì chỉ đóng.
  // Đóng giữa chừng: việc đang chạy dừng ở lần chờ kế tiếp, không gọi AI nữa (không tốn lượt).
  const cancelledRef = useRef(false);
  const close = () => {
    cancelledRef.current = true;
    if (phase === 'mealSuccess' || phase === 'workout' || phase === 'success') onComplete();
    else onClose();
  };

  // --- Budget Step ---
  const presets = [
    { label: 'Tiết kiệm', value: 50000, desc: '~50k/ngày', icon: '🥬' },
    { label: 'Vừa đủ', value: 80000, desc: '~80k/ngày', icon: '🍗' },
    { label: 'Thoải mái', value: 120000, desc: '~120k/ngày', icon: '🥩' },
    { label: 'Premium', value: 200000, desc: '~200k/ngày', icon: '🍣' },
  ];

  const handleSaveNutrition = async () => {
    cancelledRef.current = false;
    setIsSaving(true);
    setNutritionError(null);
    try {
      // 1. Lưu ngân sách (bỏ qua nếu lần trước đã lưu đúng con số này)
      if (savedBudget !== budget) {
        const ok = await userService.updateBudgetLimit(userId, budget).catch(() => false);
        if (cancelledRef.current) return;
        if (!ok) {
          setNutritionError('Chưa lưu được ngân sách. Kiểm tra kết nối mạng rồi thử lại.');
          return;
        }
        setSavedBudget(budget);
      }

      // 2. Thêm món vào tủ lạnh; món nào lưu xong thì bỏ khỏi danh sách chọn để "Thử lại" không cộng trùng
      const savedNow: string[] = [];
      for (const item of items) {
        const saved = await userService.postInventoryAdd(userId, {
          foodId: item.foodId,
          foodName: item.name,
          quantityGrams: item.quantity,
          unit: item.unit,
          expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        }).catch(() => null);
        if (cancelledRef.current) return;
        if (!saved) {
          setNutritionError(`Chưa thêm được "${item.name}" vào tủ lạnh. Kiểm tra kết nối mạng rồi thử lại.`);
          return;
        }
        savedNow.push(item.name);
        setSavedInventory(prev => [...prev, item.name]);
        setItems(prev => prev.filter(i => itemKey(i) !== itemKey(item)));
      }

      setPhase('generating');

      // 3. Lấy mục tiêu thật trong hồ sơ
      const profile = await userService.getBodyProfile();
      if (cancelledRef.current) return;
      const userGoal = profile?.goal || "maintenance";

      // 4. Tạo thực đơn AI
      let mealPlanResponse;
      try {
        mealPlanResponse = await withTimeout(userService.generateAiMealPlan(userId, {
          preferences: ["balanced"],
          budget: budget,
          inventory: [...savedInventory, ...savedNow],
          goal: userGoal,
          days: 7
        }));
      } catch (error) {
        console.error('Failed to generate meal plan:', error);
        if (cancelledRef.current) return;
        setNutritionError(`Chưa tạo được thực đơn. ${AI_BUSY}`);
        setPhase('inventory');
        return;
      }
      if (cancelledRef.current) return;
      if (!mealPlanResponse.success) {
        setNutritionError(`Chưa tạo được thực đơn. ${friendlyError(mealPlanResponse.error?.message || mealPlanResponse.message, AI_BUSY)}`);
        setPhase('inventory');
        return;
      }

      setPhase('mealSuccess');
    } catch (error) {
      console.error('Failed to save nutrition setup:', error);
      if (cancelledRef.current) return;
      setNutritionError('Chưa lưu được thiết lập. Kiểm tra kết nối mạng rồi thử lại.');
      setPhase('inventory');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveWorkout = async () => {
    cancelledRef.current = false;
    setIsSaving(true);
    setWorkoutError(null);
    try {
      const workoutPlanResponse = await withTimeout(userService.generateAiWorkoutPlan(userId));
      if (cancelledRef.current) return;
      if (!workoutPlanResponse.success) {
        setWorkoutError(`Chưa tạo được kế hoạch tập. ${friendlyError(workoutPlanResponse.error?.message || workoutPlanResponse.message, AI_BUSY)}`);
        return;
      }
      setPhase('success');
    } catch (error) {
      console.error('[AI] Failed to generate workout plan:', error);
      if (cancelledRef.current) return;
      setWorkoutError(`Chưa tạo được kế hoạch tập. ${AI_BUSY}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Render sub-components
  if (phase === 'intro') {
    return (
      <Shell step={phase} onClose={close} busy={isSaving} className="glass rounded-[3rem] p-10 border border-white/5 w-full max-w-2xl text-center animate-fade-in">
          <div className="w-20 h-20 rounded-[2rem] bg-lime/10 flex items-center justify-center mx-auto mb-8 glow-lime">
            <Brain className="w-10 h-10 text-lime" />
          </div>
          <h2 className="text-4xl font-grotesk font-bold text-white mb-4">Chào mừng, {userName}!</h2>
          <p className="text-neutral-400 text-xl mb-10 leading-relaxed">
            Bạn đã hoàn thành hồ sơ cơ bản. Tiếp theo, hãy thiết lập <strong>Dinh dưỡng</strong> & <strong>Luyện tập</strong> để AI có thể bắt đầu hỗ trợ bạn.
          </p>
          <button onClick={() => setPhase('budget')} className="btn-lime w-full py-5 text-lg font-grotesk font-bold flex items-center justify-center gap-3">
            Bắt đầu thiết lập ngay <ArrowRight className="w-6 h-6" />
          </button>
          <button type="button" onClick={close} className="mt-3 min-h-[44px] w-full rounded-2xl text-neutral-400 font-bold transition-colors hover:text-white">
            Để sau
          </button>
      </Shell>
    );
  }

  if (phase === 'budget') {
    return (
      <Shell step={phase} onClose={close} busy={isSaving} className="glass rounded-[2.5rem] p-8 border border-white/5 w-full max-w-lg animate-slide-up">
          <div className="flex items-center gap-4 mb-8 pr-12">
            <div className="w-14 h-14 rounded-2xl bg-lime/10 flex items-center justify-center">
              <DollarSign className="w-7 h-7 text-lime" />
            </div>
            <div>
              <h2 className="font-grotesk font-bold text-white text-2xl">Ngân sách ăn uống</h2>
              <p className="text-neutral-400">AI sẽ lên thực đơn phù hợp túi tiền của bạn</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-8">
            {presets.map(p => (
              <button key={p.value} onClick={() => setBudget(p.value)}
                className={`p-5 rounded-2xl text-left border transition-all ${budget === p.value ? 'glass-lime border-lime/30' : 'glass border-white/5 hover:border-white/15'}`}>
                <div className="text-3xl mb-2">{p.icon}</div>
                <div className={`font-grotesk font-bold ${budget === p.value ? 'text-lime' : 'text-white'}`}>{p.label}</div>
                <div className="text-neutral-400 text-xs mt-1">{p.desc}</div>
              </button>
            ))}
          </div>

          <div className="mb-8">
            <div className="flex items-center gap-4">
              <button onClick={() => setBudget(b => Math.max(10000, b - 10000))} aria-label="Giảm 10.000 ₫" className="w-12 h-12 rounded-xl glass border border-white/10 flex items-center justify-center text-white hover:border-lime/30 transition-all">
                <Minus className="w-5 h-5" />
              </button>
              <div className="flex-1 relative">
                <input type="number" inputMode="numeric" aria-label="Ngân sách mỗi ngày (₫)" value={budget} onChange={e => setBudget(Number(e.target.value))}
                  className="w-full bg-white/[0.06] border border-white/10 rounded-2xl px-4 py-4 text-white text-center font-grotesk font-bold text-2xl focus:outline-none focus:border-lime/40 transition-all" />
              </div>
              <button onClick={() => setBudget(b => b + 10000)} aria-label="Tăng 10.000 ₫" className="w-12 h-12 rounded-xl glass border border-white/10 flex items-center justify-center text-white hover:border-lime/30 transition-all">
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <button onClick={() => setPhase('inventory')} className="btn-lime w-full py-4 font-grotesk font-bold text-lg flex items-center justify-center gap-2">
            Tiếp theo <ArrowRight className="w-5 h-5" />
          </button>
          <button type="button" onClick={close} className="mt-3 min-h-[44px] w-full rounded-2xl text-neutral-400 font-bold transition-colors hover:text-white">
            Để sau
          </button>
      </Shell>
    );
  }

  if (phase === 'inventory') {
    return (
      <Shell step={phase} onClose={close} busy={isSaving} className="glass rounded-[2.5rem] p-8 border border-white/5 w-full max-w-lg animate-slide-up">
          <div className="flex items-center gap-4 mb-8 pr-12">
            <div className="w-14 h-14 rounded-2xl bg-electric/10 flex items-center justify-center">
              <Package className="w-7 h-7 text-electric" />
            </div>
            <div>
              <h2 className="font-grotesk font-bold text-white text-2xl">Kho thực phẩm</h2>
              <p className="text-neutral-400">Tuỳ chọn — thêm món có sẵn để AI ưu tiên dùng, hoặc bỏ qua để AI tự chọn</p>
            </div>
          </div>

          <div className="mb-6">
            <FoodInventoryPicker items={items} onChange={setItems} />
          </div>

          {savedInventory.length > 0 && (
            <p className="mb-4 text-sm text-neutral-400">Đã thêm vào tủ lạnh: {savedInventory.join(', ')}</p>
          )}

          {nutritionError ? (
            <ErrorBox message={nutritionError} onRetry={handleSaveNutrition} onLater={close} retrying={isSaving} />
          ) : (
            <>
              <button onClick={handleSaveNutrition} disabled={isSaving}
                className="btn-lime w-full py-4 font-grotesk font-bold text-lg flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
                {isSaving
                  ? <Loader2 className="w-6 h-6 animate-spin" />
                  : items.length > 0
                    ? <>Hoàn tất Dinh dưỡng <Check className="w-5 h-5" /></>
                    : <>Bỏ qua, tạo thực đơn ngay <ArrowRight className="w-5 h-5" /></>}
              </button>
              <button type="button" onClick={close} className="mt-3 min-h-[44px] w-full rounded-2xl text-neutral-400 font-bold transition-colors hover:text-white">
                Để sau
              </button>
            </>
          )}
      </Shell>
    );
  }

  if (phase === 'generating' || phase === 'mealSuccess') {
    return (
      <Shell step={phase} onClose={close} busy={isSaving} className="glass rounded-[3rem] p-16 border border-white/5 w-full max-w-xl text-center">
          {phase === 'generating' && (
            <>
              <div className="relative w-24 h-24 mx-auto mb-10">
                <div className="absolute inset-0 border-4 border-lime/10 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-lime rounded-full border-t-transparent animate-spin"></div>
                <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 text-lime animate-pulse" />
              </div>
              <h2 className="text-3xl font-grotesk font-bold text-white mb-4" aria-live="polite">AI đang tạo thực đơn</h2>
              <p className="text-neutral-400 text-xl">AI đang phân tích hồ sơ và kho thực phẩm để tạo thực đơn tối ưu cho 7 ngày tới...</p>
            </>
          )}

          {phase === 'mealSuccess' && (
            <div className="text-center animate-fade-in py-8">
              <div className="w-20 h-20 bg-lime/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <Brain className="w-10 h-10 text-lime" />
              </div>
              <h3 className="text-2xl font-grotesk font-bold text-white mb-2">Kế Hoạch Đã Sẵn Sàng!</h3>
              <p className="text-neutral-500 mb-8 max-w-sm mx-auto">
                Thực đơn 7 ngày thông minh của bạn đã được tạo. AI đã tối ưu bữa ăn theo ngân sách và kho thực phẩm của bạn.
              </p>

              <div className="grid grid-cols-1 gap-4 max-w-xs mx-auto">
                <button
                  onClick={() => setPhase('workout')}
                  className="btn-lime py-4 text-sm font-bold uppercase tracking-widest flex items-center justify-center gap-3"
                >
                  <Activity className="w-5 h-5" />
                  Thiết lập kế hoạch tập luyện
                </button>
                <button
                  onClick={() => onComplete('diet')}
                  className="w-full py-4 rounded-2xl border border-white/10 text-white font-bold text-sm uppercase tracking-widest hover:bg-white/[0.06] transition-all flex items-center justify-center gap-3"
                >
                  <Calendar className="w-5 h-5" />
                  Đến tab dinh dưỡng
                </button>
              </div>
            </div>
          )}
      </Shell>
    );
  }

  if (phase === 'workout') {
    return (
      <Shell step={phase} onClose={close} busy={isSaving} className="glass rounded-[3rem] p-12 border border-white/5 w-full max-w-2xl text-center animate-fade-in">
          <div className="w-20 h-20 rounded-full bg-lime/10 flex items-center justify-center mx-auto mb-8">
            <Check className="w-10 h-10 text-lime" />
          </div>
          <h2 className="text-3xl font-grotesk font-bold text-white mb-4">Dinh dưỡng đã sẵn sàng!</h2>
          <p className="text-neutral-400 text-lg mb-10">
            Bước cuối cùng: Để đạt mục tiêu nhanh hơn, AI sẽ thiết kế một <strong>Kế hoạch luyện tập</strong> phù hợp với thể trạng của bạn.
          </p>
          {workoutError ? (
            <ErrorBox message={workoutError} onRetry={handleSaveWorkout} onLater={close} retrying={isSaving} />
          ) : (
            <div className="flex flex-wrap gap-4">
              <button onClick={handleSaveWorkout} disabled={isSaving} className="btn-lime flex-1 py-4 font-grotesk font-bold text-lg flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
                {isSaving ? <Loader2 className="w-6 h-6 animate-spin" /> : <>Tạo kế hoạch tập <ArrowRight className="w-6 h-6" /></>}
              </button>
              <button onClick={close} className="glass px-8 py-4 rounded-2xl text-neutral-400 font-bold hover:text-white transition-all">Để sau</button>
            </div>
          )}
      </Shell>
    );
  }

  if (phase === 'success') {
    return (
      <Shell step={phase} onClose={close} busy={isSaving} className="glass rounded-[3rem] p-16 border border-white/5 w-full max-w-xl text-center">
          <div className="w-24 h-24 rounded-full bg-lime/10 flex items-center justify-center mx-auto mb-10 glow-lime">
            <Check className="w-12 h-12 text-lime" strokeWidth={3} />
          </div>
          <h2 className="text-4xl font-grotesk font-bold text-white mb-4">Hệ thống đã sẵn sàng!</h2>
          <p className="text-neutral-400 text-xl mb-12">Tất cả kế hoạch đã được đồng bộ. Hãy bắt đầu hành trình chinh phục mục tiêu của bạn.</p>
          <button onClick={() => onComplete()} className="btn-lime w-full py-5 text-xl font-grotesk font-bold">Khám phá Dashboard</button>
      </Shell>
    );
  }

  return null;
}
