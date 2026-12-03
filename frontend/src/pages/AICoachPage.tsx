import { useState, useRef, useEffect } from 'react';
import { goalLabel } from '../lib/goalLabel';
import { Brain, Send, Zap, Sparkles, ChevronRight, Dumbbell, Flame, Star, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthContext } from '../context/AuthContext';
import { useDashboard } from '../hooks/useDashboard';
import { userService } from '../services/userService';
import { trainingService } from '../services/trainingService';
import { aiService } from '../services/aiService';
import { useAiUsage } from '../hooks/useAiUsage';
import { AiUsageBadge } from '../components/AiUsageBadge';
import { AiUpgradeModal } from '../components/AiUpgradeModal';

interface Message {
  id: number;
  role: 'ai' | 'user';
  content: string;
  timestamp: Date;
  type?: 'text' | 'analysis';
}

function recoveryLabel(rec?: string) {
  const r = (rec || '').toLowerCase();
  if (r === 'rest') return { label: 'Nên nghỉ', color: 'text-orange-600' };
  if (r === 'light') return { label: 'Tập nhẹ', color: 'text-blue-600' };
  return { label: 'Sẵn sàng', color: 'text-teal-700' };
}

export default function AICoachPage() {
  const { user } = useAuthContext();
  const { data } = useDashboard();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [goalText, setGoalText] = useState<string>('');
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastMsgRef = useRef<HTMLDivElement>(null);
  const greetedRef = useRef(false);
  const { usage, packages: aiPackages, refresh: refreshUsage } = useAiUsage(user?.id ?? null);

  const storageKey = user?.id ? `coach_chat_${user.id}` : 'coach_chat';

  const userName = user?.fullName || user?.email?.split('@')[0] || 'bạn';
  const summary = data?.userSummary;
  const stats = data?.stats;
  const recovery = data?.recovery;
  const todayWorkouts = data?.todayWorkouts || [];
  // Dữ liệu đã map sang `done` (trước đây lọc theo `completed` → không bao giờ nhận ra bài đã xong).
  const nextWorkout = todayWorkouts.find((w: any) => !w.done);
  const allDoneToday = todayWorkouts.length > 0 && !nextWorkout;
  // Có plan tập không — để phân biệt "ngày nghỉ" với "chưa có kế hoạch" khi hôm nay không có bài.
  const [hasTrainingPlan, setHasTrainingPlan] = useState<boolean | null>(null);
  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    trainingService.getUserTraining(user.id)
      .then(list => { if (alive) setHasTrainingPlan(list.some(t => ['active', 'ACTIVE', 'IN_PROGRESS'].includes(String(t.status)))); })
      .catch(() => { if (alive) setHasTrainingPlan(null); });
    return () => { alive = false; };
  }, [user?.id]);
  const rec = recoveryLabel(recovery?.recommendation);

  // Lấy mục tiêu thật của user
  useEffect(() => {
    let mounted = true;
    userService.getBodyProfile().then((b: any) => {
      if (!mounted || !b?.goal) return;
      setGoalText(goalLabel(b.goal, b.goal));
    }).catch(() => {});
    return () => { mounted = false; };
  }, [user?.id]);

  // Khôi phục lịch sử chat đã lưu
  useEffect(() => {
    if (!user?.id) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Message[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed.map(m => ({ ...m, timestamp: new Date(m.timestamp) })));
          greetedRef.current = true;
        }
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Lời chào cá nhân hóa (chỉ khi chưa có lịch sử)
  useEffect(() => {
    if (greetedRef.current || messages.length > 0) return;
    if (!summary && !goalText) return;
    greetedRef.current = true;

    const parts: string[] = [`Chào ${userName}, mình là huấn luyện viên AI của bạn.`];
    if (goalText) parts.push(`Mục tiêu hiện tại của bạn là ${goalText}.`);
    if (summary?.streakDays && summary.streakDays > 0) parts.push(`Bạn đang giữ chuỗi ${summary.streakDays} ngày — tuyệt vời!`);
    parts.push('Bạn muốn mình tư vấn gì hôm nay — bài tập, dinh dưỡng hay điều chỉnh kế hoạch?');

    setMessages([{ id: 1, role: 'ai', content: parts.join(' '), timestamp: new Date(), type: 'text' }]);
  }, [summary, goalText, userName, messages.length]);

  // Lưu lịch sử + auto scroll
  useEffect(() => {
    const el = scrollRef.current;
    const last = messages[messages.length - 1];
    if (el) {
      if (last?.role === 'ai' && lastMsgRef.current) {
        // Tin AI có thể rất dài → đưa ĐẦU tin nhắn vào tầm nhìn (không nhảy xuống đáy
        // để khỏi che mất phần trên, nhất là trên màn hình mobile thấp)
        const cRect = el.getBoundingClientRect();
        const mRect = lastMsgRef.current.getBoundingClientRect();
        el.scrollTop += (mRect.top - cRect.top) - 12;
      } else {
        // Tin của user / typing → cuộn xuống đáy như thường
        el.scrollTop = el.scrollHeight;
      }
    }
    if (user?.id && messages.length > 0) {
      try { localStorage.setItem(storageKey, JSON.stringify(messages)); } catch { /* ignore */ }
    }
  }, [messages, isTyping, user?.id, storageKey]);

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || !user?.id || isTyping) return;

    const userMsg: Message = { id: Date.now(), role: 'user', content, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const response = await aiService.chat(user.id, content, history as any);

      if (response.success && response.data) {
        const chatData = (response.data as any).data || response.data;
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          role: 'ai',
          content: chatData.response || 'Mình chưa nhận được phản hồi, bạn thử lại nhé.',
          timestamp: new Date(),
          type: 'analysis',
        }]);
        refreshUsage(); // cập nhật credit sau mỗi tin nhắn
      } else if (response.error?.code === 'QUOTA_EXCEEDED') {
        // Hết credit → mở modal nâng cấp
        setUpgradeModalOpen(true);
      } else {
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          role: 'ai',
          content: 'Kết nối tới Coach bị gián đoạn. ' + (response.error?.message || 'Bạn thử lại sau giây lát nhé.'),
          timestamp: new Date(),
        }]);
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'ai',
        content: 'Có lỗi xảy ra khi kết nối. Vui lòng thử lại.',
        timestamp: new Date(),
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const clearChat = () => {
    if (user?.id) { try { localStorage.removeItem(storageKey); } catch { /* ignore */ } }
    greetedRef.current = false;
    setMessages([]);
  };

  // Gợi ý câu hỏi theo mục tiêu
  const suggestions = [
    goalText ? `Gợi ý bài tập cho mục tiêu ${goalText}` : 'Hôm nay nên tập gì?',
    'Điều chỉnh thực đơn hôm nay',
    'Phân tích tiến độ tuần này',
    'Bài tập nhanh 20 phút',
  ];

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-5 animate-fade-in text-slate-900 lg:h-[calc(100vh-9rem)]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center">
            <Brain className="w-6 h-6 text-teal-700" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-teal-700">Trợ lý cá nhân</p>
            <h1 className="font-grotesk font-bold text-2xl text-slate-950 tracking-tight leading-none">AI Coach</h1>
            <div className="flex items-center gap-1.5 mt-1">
              <div className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
              <span className="text-teal-700 text-[10px] font-bold uppercase tracking-widest">Trực tuyến</span>
            </div>
          </div>
        </div>
        {messages.length > 1 && (
          <button onClick={clearChat}
            className="rounded-xl px-4 py-2 border border-slate-200 bg-white text-slate-500 hover:text-red-500 hover:border-red-200 transition-all flex items-center gap-2 text-sm font-grotesk font-bold">
            <Trash2 className="w-4 h-4" /> Xóa hội thoại
          </button>
        )}
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-5 min-h-0 lg:overflow-hidden">
        {/* Khu chat */}
        <div className="rounded-[18px] border border-slate-200 bg-white shadow-[0_12px_30px_rgba(15,23,42,0.06)] flex flex-col overflow-hidden min-h-0 h-[calc(100dvh-14rem)] lg:flex-1 lg:h-auto">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-5 scrollbar-hide min-h-0">
            {messages.map((msg, i) => (
              <div key={msg.id} ref={i === messages.length - 1 ? lastMsgRef : undefined} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[82%] rounded-2xl px-5 py-4 ${
                  msg.role === 'user'
                    ? 'bg-teal-700 text-white font-medium'
                    : 'bg-slate-50 border border-slate-200 text-slate-700'
                }`}>
                  {msg.type === 'analysis' && (
                    <div className="flex items-center gap-2 mb-2 text-blue-600">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-bold uppercase tracking-widest">Phân tích từ Coach</span>
                    </div>
                  )}
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  <div className={`text-[11px] mt-2 uppercase font-bold tracking-widest ${msg.role === 'user' ? 'text-teal-100/80' : 'text-slate-400'}`}>
                    {msg.timestamp.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="p-5 bg-slate-50 border-t border-slate-200">
            <div className="flex items-center gap-2 mb-3 overflow-x-auto pb-2 scrollbar-hide">
              {suggestions.map(s => (
                <button key={s} onClick={() => send(s)}
                  className="whitespace-nowrap rounded-xl px-3.5 py-2 border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 hover:text-teal-800 hover:border-teal-200 transition-all">
                  {s}
                </button>
              ))}
            </div>
            <div className="relative">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && send()}
                placeholder="Hỏi Coach bất cứ điều gì..."
                className="w-full bg-white border border-slate-200 rounded-2xl pl-5 pr-16 py-4 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-300 transition-all"
              />
              <button onClick={() => send()} disabled={!input.trim() || isTyping}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-teal-700 p-2.5 rounded-xl hover:bg-teal-800 active:scale-95 transition-all disabled:opacity-40">
                <Send className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar — DỮ LIỆU THẬT */}
        <div className="w-full lg:w-72 flex flex-col gap-5">
          <div className="rounded-[18px] border border-slate-200 bg-white shadow-[0_12px_30px_rgba(15,23,42,0.06)] p-6">
            <h3 className="font-grotesk font-bold text-slate-950 text-base mb-3 flex items-center gap-2.5">
              <Zap className="w-4 h-4 text-teal-700" /> Chỉ số của bạn
            </h3>
            {/* AI credit badge */}
            {usage && (
              <div className="mb-4">
                <AiUsageBadge
                  usage={usage}
                  actionCost={1}
                  onUpgradeClick={() => setUpgradeModalOpen(true)}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500 text-[10px] uppercase font-bold tracking-widest mb-1">Cấp độ</div>
                <div className="font-grotesk font-bold text-xl text-teal-700 flex items-center gap-1">
                  <Star className="w-4 h-4" fill="currentColor" /> {summary?.level ?? 1}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500 text-[10px] uppercase font-bold tracking-widest mb-1">Chuỗi ngày</div>
                <div className="font-grotesk font-bold text-xl text-orange-600 flex items-center gap-1">
                  <Flame className="w-4 h-4" fill="currentColor" /> {summary?.streakDays ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500 text-[10px] uppercase font-bold tracking-widest mb-1">Kcal đốt</div>
                <div className="font-grotesk font-bold text-xl text-slate-950">{stats?.caloriesBurned ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500 text-[10px] uppercase font-bold tracking-widest mb-1">Phục hồi</div>
                <div className={`font-grotesk font-bold text-xl ${rec.color}`}>{rec.label}</div>
              </div>
            </div>
            {goalText && (
              <div className="mt-5 pt-4 border-t border-slate-100">
                <div className="text-slate-500 text-[10px] uppercase font-bold tracking-widest mb-1">Mục tiêu</div>
                <div className="font-grotesk font-bold text-base text-slate-950">{goalText}</div>
              </div>
            )}
          </div>

          {/* Mục tiêu kế tiếp — buổi tập thật hôm nay */}
          <div className="rounded-[18px] border border-teal-100 bg-[linear-gradient(135deg,#f0fdfa,#ffffff_62%,#fff7ed)] p-6 flex-1 dark:border-teal-400/20 dark:bg-[linear-gradient(135deg,#0f2a28,#111827_62%,#1f1a12)]">
            <h3 className="font-grotesk font-bold text-slate-950 text-base mb-3 flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-blue-600" /> Việc cần làm
            </h3>
            {allDoneToday ? (
              <>
                <p className="text-slate-600 text-sm leading-relaxed mb-5">
                  Bạn đã hoàn thành <span className="text-slate-950 font-semibold">{todayWorkouts.length} bài</span> hôm nay. Nghỉ ngơi, ăn đủ đạm và ngủ sâu để cơ phục hồi nhé!
                </p>
                <Link to="/dashboard/diet" className="w-full rounded-xl border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 transition-colors py-2.5 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2">
                  Xem thực đơn hôm nay <ChevronRight className="w-4 h-4" />
                </Link>
              </>
            ) : !nextWorkout && hasTrainingPlan ? (
              <>
                <p className="text-slate-600 text-sm leading-relaxed mb-5">
                  Hôm nay là <span className="text-slate-950 font-semibold">ngày phục hồi</span> theo lịch. Đi bộ nhẹ, giãn cơ 10 phút là đủ.
                </p>
                <Link to="/dashboard/workout" className="w-full rounded-xl border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 transition-colors py-2.5 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2">
                  Xem lịch tập <ChevronRight className="w-4 h-4" />
                </Link>
              </>
            ) : nextWorkout ? (
              <>
                <p className="text-slate-600 text-sm leading-relaxed mb-5">
                  Buổi tập hôm nay: <span className="text-slate-950 font-semibold">{nextWorkout.name || (nextWorkout as { title?: string }).title || 'Buổi tập của bạn'}</span>
                </p>
                <Link to="/dashboard/workout" className="w-full rounded-xl bg-teal-700 text-white hover:bg-teal-800 transition-colors py-2.5 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2">
                  <Dumbbell className="w-4 h-4" /> Vào tập ngay
                </Link>
              </>
            ) : (
              <>
                <p className="text-slate-600 text-sm leading-relaxed mb-5">
                  Chưa có buổi tập cho hôm nay. Tạo kế hoạch để bắt đầu hành trình của bạn.
                </p>
                <Link to="/dashboard/workout" className="w-full rounded-xl bg-teal-700 text-white hover:bg-teal-800 transition-colors py-2.5 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2">
                  Tạo kế hoạch <ChevronRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Upgrade modal */}
      <AiUpgradeModal
        isOpen={upgradeModalOpen}
        userId={user?.id ?? 0}
        usage={usage ?? null}
        packages={aiPackages}
        onClose={() => setUpgradeModalOpen(false)}
        onUpgradeSuccess={() => { refreshUsage(); setUpgradeModalOpen(false); }}
      />
    </div>
  );
}
