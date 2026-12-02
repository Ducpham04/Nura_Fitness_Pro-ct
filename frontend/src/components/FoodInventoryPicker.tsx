import { useEffect, useId, useMemo, useState } from 'react';
import { Check, Loader2, Minus, Package, Plus, Search } from 'lucide-react';
import { foodService, FoodCatalogItem } from '../services/foodService';
import { friendlyError } from '../lib/friendlyError';

export interface SelectedFoodInventoryItem {
  id: string;
  foodId: number;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  caloriesPer100g?: number;
}

interface Props {
  items: SelectedFoodInventoryItem[];
  onChange: (items: SelectedFoodInventoryItem[]) => void;
  /**
   * 'dark' (mặc định): luôn dùng màu cho nền tối (SetupWizard, Tủ lạnh).
   * 'theme': theo chế độ sáng/tối của app — dùng trong modal nền sáng (Tạo kế hoạch AI), nếu không chữ trắng trên nền trắng.
   */
  surface?: 'dark' | 'theme';
}

// Nhóm thực phẩm trong DB là tiếng Anh (PROTEIN, FAT…) → nhãn tiếng Việt cho người dùng.
const CATEGORY_VI: Record<string, string> = {
  PROTEIN: 'Chất đạm', FAT: 'Chất béo', CARB: 'Tinh bột', CARBS: 'Tinh bột', CARBOHYDRATE: 'Tinh bột',
  FIBER: 'Chất xơ', VEGETABLE: 'Rau củ', FRUIT: 'Trái cây', DAIRY: 'Sữa', GRAIN: 'Ngũ cốc',
  SEAFOOD: 'Hải sản', MEAT: 'Thịt', BEVERAGE: 'Đồ uống', DRINK: 'Đồ uống', SNACK: 'Ăn vặt', GENERAL: 'Khác',
};
const categoryLabel = (c?: string) => (c ? CATEGORY_VI[c.trim().toUpperCase()] ?? c : 'Khác');

const DARK = {
  input: 'bg-white/[0.06] border-white/10 text-white',
  title: 'text-white',
  list: 'border-white/10 bg-white/[0.04]',
  row: 'border-white/5 hover:bg-white/[0.06]',
  icon: 'bg-white/[0.06] text-neutral-400',
  step: 'glass border-white/10 text-white',
  qty: 'bg-black/20 border-white/10',
};
const THEME = {
  input: 'bg-slate-50 border-slate-200 text-slate-900 dark:bg-white/[0.06] dark:border-white/10 dark:text-white',
  title: 'text-slate-900 dark:text-white',
  list: 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.04]',
  row: 'border-slate-100 hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/[0.06]',
  icon: 'bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-neutral-400',
  step: 'bg-white border-slate-200 text-slate-900 dark:bg-white/[0.06] dark:border-white/10 dark:text-white',
  qty: 'bg-slate-50 border-slate-200 dark:bg-black/20 dark:border-white/10',
};

export default function FoodInventoryPicker({ items, onChange, surface = 'dark' }: Props) {
  const c = surface === 'theme' ? THEME : DARK;
  const searchId = useId();
  const [foods, setFoods] = useState<FoodCatalogItem[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    const loadFoods = async () => {
      setLoading(true);
      setError('');
      const response = await foodService.getFoods();
      if (!mounted) return;
      if (response.success && response.data) {
        setFoods(response.data);
      } else {
        setError(friendlyError(response.error?.message, 'Chưa tải được danh sách thực phẩm. Kiểm tra kết nối mạng rồi thử lại.'));
      }
      setLoading(false);
    };

    loadFoods();
    return () => {
      mounted = false;
    };
  }, []);

  const filteredFoods = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return foods;
    return foods.filter((food) => food.name.toLowerCase().includes(needle));
  }, [foods, query]);

  const selectedByFoodId = useMemo(() => {
    return new Map(items.map((item) => [item.foodId, item]));
  }, [items]);

  const addFood = (food: FoodCatalogItem) => {
    if (selectedByFoodId.has(food.id)) return;
    onChange([
      ...items,
      {
        id: String(food.id),
        foodId: food.id,
        name: food.name,
        category: food.category || 'General',
        quantity: 100,
        unit: 'g',
        caloriesPer100g: food.calories,
      },
    ]);
  };

  const removeFood = (foodId: number) => {
    onChange(items.filter((item) => item.foodId !== foodId));
  };

  const updateQuantity = (foodId: number, quantity: number) => {
    onChange(items.map((item) => (
      item.foodId === foodId ? { ...item, quantity: Math.max(1, Math.round(quantity || 1)) } : item
    )));
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={searchId} className="text-[10px] font-bold text-neutral-500 uppercase tracking-[0.2em] mb-3 block">
          Tìm thực phẩm
        </label>
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
          <input
            id={searchId}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={`w-full border rounded-2xl pl-12 pr-4 py-3 text-sm focus:outline-none focus:border-lime/40 ${c.input}`}
            placeholder="Nhập tên thực phẩm, ví dụ: gà, trứng, gạo..."
          />
        </div>
      </div>

      {items.length > 0 && (
        <div className="space-y-2">
          <div className="text-[10px] font-bold text-lime uppercase tracking-[0.2em]">Đã chọn</div>
          {items.map((item) => (
            <div key={item.foodId} className="glass-lime rounded-2xl p-3 border border-lime/20 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className={`text-sm font-grotesk font-bold truncate ${c.title}`}>{item.name}</div>
                <div className="text-neutral-400 text-xs">{categoryLabel(item.category)} · {item.caloriesPer100g || 0} kcal/100g</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => updateQuantity(item.foodId, item.quantity - 50)} aria-label={`Giảm 50 g ${item.name}`} className={`w-8 h-8 rounded-lg border flex items-center justify-center ${c.step}`}>
                  <Minus className="w-3 h-3" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  min={1}
                  value={item.quantity}
                  aria-label={`Số gram ${item.name}`}
                  onChange={(event) => updateQuantity(item.foodId, Number(event.target.value))}
                  className={`w-20 border rounded-lg px-2 py-2 text-center ${surface === 'theme' ? 'text-teal-700 dark:text-lime' : 'text-lime'} font-grotesk font-bold text-sm focus:outline-none focus:border-lime/40 ${c.qty}`}
                />
                <span className="text-neutral-400 text-xs w-4">g</span>
                <button type="button" onClick={() => updateQuantity(item.foodId, item.quantity + 50)} aria-label={`Tăng 50 g ${item.name}`} className={`w-8 h-8 rounded-lg border flex items-center justify-center ${c.step}`}>
                  <Plus className="w-3 h-3" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => removeFood(item.foodId)} aria-label={`Bỏ ${item.name}`} className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 flex items-center justify-center">
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className={`rounded-2xl border max-h-72 overflow-y-auto ${c.list}`}>
        {loading ? (
          <div className="h-36 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-lime animate-spin" />
          </div>
        ) : error ? (
          <div className="p-4 text-sm text-red-300">{error}</div>
        ) : filteredFoods.length === 0 ? (
          <div className="p-6 text-center text-neutral-500 text-sm">Không tìm thấy thực phẩm phù hợp.</div>
        ) : (
          filteredFoods.map((food) => {
            const selected = selectedByFoodId.has(food.id);
            return (
              <button
                type="button"
                key={food.id}
                onClick={() => (selected ? removeFood(food.id) : addFood(food))}
                className={`w-full p-3 flex items-center justify-between gap-3 text-left border-b last:border-b-0 transition-colors ${c.row} ${selected ? 'bg-lime/10' : ''}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${selected ? 'bg-lime text-obsidian' : c.icon}`}>
                    {selected ? <Check className="w-4 h-4" /> : <Package className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className={`text-sm font-grotesk font-bold truncate ${selected ? (surface === 'theme' ? 'text-teal-700 dark:text-lime' : 'text-lime') : c.title}`}>{food.name}</div>
                    <div className="text-xs text-neutral-500 truncate">
                      {categoryLabel(food.category)} · {food.calories || 0} kcal/100g
                    </div>
                  </div>
                </div>
                <Plus className={`w-4 h-4 shrink-0 ${selected ? 'text-lime rotate-45' : 'text-neutral-500'}`} />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
