'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Toast from '@/components/Toast';
import { useAddToCart, useCurrentUser, type ApiError } from '@/lib/hooks';
import { clearToken } from '@/lib/auth';

interface AddToCartButtonProps {
  productId: number;
  stock: number;
}

export default function AddToCartButton({ productId, stock }: AddToCartButtonProps) {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const { data: user } = useCurrentUser();
  const addToCart = useAddToCart();
  const [quantity, setQuantity] = useState(1);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const isOutOfStock = stock <= 0;

  const handleAdd = async () => {
    // Гостя відправляємо на логін і потім назад на товар
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    try {
      await addToCart.mutateAsync({ product_id: productId, quantity });
      setToast({ message: 'Додано в кошик', type: 'success' });
      setQuantity(1);
    } catch (e) {
      const err = e as ApiError;
      if (err?.status === 401) {
        clearToken();
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
      } else if (err?.detail === 'Not enough stock') {
        setToast({ message: 'Стільки немає на складі (з урахуванням того, що вже в кошику)', type: 'error' });
      } else {
        setToast({ message: err?.detail || 'Не вдалося додати в кошик', type: 'error' });
      }
    }
  };

  if (isOutOfStock) {
    return (
      <button
        disabled
        className="w-full py-3 px-6 rounded-lg bg-[#1F2833] border-2 border-[#45A29E] text-[#C5C6C7] font-semibold cursor-not-allowed opacity-60"
      >
        Немає в наявності
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="text-sm text-[#45A29E]">Кількість:</span>
        <div className="flex items-center rounded-lg border-2 border-[#45A29E] overflow-hidden">
          <button
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1}
            className="w-10 h-10 text-[#C5C6C7] hover:bg-[#45A29E] hover:text-[#0B0C10] transition-colors disabled:opacity-40"
            aria-label="Менше"
          >
            −
          </button>
          <span className="w-12 text-center text-[#FFFFFF] font-semibold">{quantity}</span>
          <button
            onClick={() => setQuantity((q) => Math.min(stock, q + 1))}
            disabled={quantity >= stock}
            className="w-10 h-10 text-[#C5C6C7] hover:bg-[#45A29E] hover:text-[#0B0C10] transition-colors disabled:opacity-40"
            aria-label="Більше"
          >
            +
          </button>
        </div>
      </div>

      <button
        onClick={handleAdd}
        disabled={addToCart.isPending}
        className="w-full py-3 px-6 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] hover:shadow-[0_0_20px_rgba(102,252,241,0.4)] transition-all disabled:opacity-60"
      >
        {addToCart.isPending ? 'Додаємо...' : user ? 'Додати в кошик' : 'Увійдіть, щоб купити'}
      </button>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
