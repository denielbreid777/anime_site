'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Modal from '@/components/Modal';
import Toast from '@/components/Toast';
import Skeleton from '@/components/Skeleton';
import OrderStatusBadge from '@/components/OrderStatusBadge';
import { useCancelOrder, useCurrentUser, useOrder, type ApiError } from '@/lib/hooks';
import { clearToken } from '@/lib/auth';
import { formatDate, formatPrice, ORDER_STATUS_LABELS, ORDER_STEPS } from '@/lib/orders';

interface OrderDetailContentProps {
  orderId: number;
  justCreated: boolean;
}

export default function OrderDetailContent({ orderId, justCreated }: OrderDetailContentProps) {
  const router = useRouter();
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const { data: order, isLoading, error } = useOrder(orderId);
  const cancelOrder = useCancelOrder();

  const [showCancel, setShowCancel] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(
    justCreated ? { message: 'Замовлення оформлено', type: 'success' } : null
  );

  useEffect(() => {
    if (!userLoading && !user) {
      router.push(`/login?next=/orders/${orderId}`);
    }
  }, [userLoading, user, router, orderId]);

  const handleCancel = async () => {
    try {
      await cancelOrder.mutateAsync(orderId);
      setToast({ message: 'Замовлення скасовано', type: 'success' });
    } catch (e) {
      const err = e as ApiError;
      if (err?.status === 401) {
        clearToken();
        router.push(`/login?next=/orders/${orderId}`);
        return;
      }
      setToast({
        message: err?.detail === 'Only pending order can be cancelled'
          ? 'Скасувати можна тільки замовлення, яке ще очікує оплати'
          : err?.detail || 'Не вдалося скасувати замовлення',
        type: 'error',
      });
    } finally {
      setShowCancel(false);
    }
  };

  if (userLoading || isLoading || !user) {
    return (
      <>
        <Header user={user || null} />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-4">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </>
    );
  }

  if (error || !order) {
    return (
      <>
        <Header user={user || null} />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <p className="text-red-400 mb-4">Замовлення не знайдено</p>
          <Link
            href="/orders"
            className="inline-block px-6 py-2 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] transition-colors"
          >
            До моїх замовлень
          </Link>
        </div>
      </>
    );
  }

  const isCancelled = order.status === 'cancelled';
  const currentStep = ORDER_STEPS.indexOf(order.status);

  return (
    <>
      <Header user={user} />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link href="/orders" className="text-sm text-[#45A29E] hover:text-[#66FCF1] transition-colors">
          ← Мої замовлення
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-4 mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-[#FFFFFF]">Замовлення #{order.id}</h1>
            <p className="text-[#45A29E] mt-1">{formatDate(order.created_at)}</p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        {/* Статус кроками */}
        <div className="bg-[#1F2833] rounded-2xl shadow-2xl p-6 mb-6">
          {isCancelled ? (
            <div className="flex items-center gap-3 text-red-400">
              <span className="w-8 h-8 rounded-full bg-red-900 flex items-center justify-center font-bold">✕</span>
              <span className="font-semibold">Замовлення скасовано. Товар повернуто на склад.</span>
            </div>
          ) : (
            <div className="flex items-center">
              {ORDER_STEPS.map((step, index) => {
                const done = index <= currentStep;
                return (
                  <div key={step} className="flex items-center flex-1 last:flex-none">
                    <div className="flex flex-col items-center">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                          done ? 'bg-[#66FCF1] text-[#0B0C10] shadow-[0_0_15px_rgba(102,252,241,0.5)]' : 'bg-[#0B0C10] text-[#45A29E] border-2 border-[#45A29E]'
                        }`}
                      >
                        {done ? '✓' : index + 1}
                      </span>
                      <span className={`text-xs mt-2 text-center ${done ? 'text-[#FFFFFF]' : 'text-[#45A29E]'}`}>
                        {ORDER_STATUS_LABELS[step]}
                      </span>
                    </div>
                    {index < ORDER_STEPS.length - 1 && (
                      <div className={`flex-1 h-0.5 mx-2 mb-6 ${index < currentStep ? 'bg-[#66FCF1]' : 'bg-[#45A29E]/30'}`} />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Товари */}
        <div className="bg-[#1F2833] rounded-2xl shadow-2xl p-6">
          <h2 className="text-xl font-bold text-[#FFFFFF] mb-4">Товари</h2>
          <div className="divide-y divide-[#45A29E]/30">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-4 py-3">
                <div className="min-w-0">
                  {item.product_id ? (
                    <Link href={`/shop/${item.product_id}`} className="text-[#FFFFFF] hover:text-[#66FCF1] transition-colors">
                      {item.product_name || 'Товар'}
                    </Link>
                  ) : (
                    <span className="text-[#FFFFFF]">{item.product_name || 'Товар'}</span>
                  )}
                  <p className="text-sm text-[#45A29E]">
                    {formatPrice(item.price)} × {item.quantity}
                  </p>
                </div>
                <span className="font-semibold text-[#C5C6C7] whitespace-nowrap">
                  {formatPrice(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="flex justify-between items-center pt-4 mt-2 border-t border-[#45A29E]">
            <span className="text-lg font-semibold text-[#FFFFFF]">Разом</span>
            <span className="text-2xl font-bold text-[#66FCF1]">{formatPrice(order.total_price)}</span>
          </div>
          <p className="text-xs text-[#45A29E] mt-3">Ціни вказані на момент покупки.</p>
        </div>

        {order.status === 'pending' && (
          <div className="mt-6 flex justify-end">
            <button
              onClick={() => setShowCancel(true)}
              className="px-6 py-3 rounded-lg border-2 border-red-500 text-red-400 font-semibold hover:bg-red-900 transition-colors"
            >
              Скасувати замовлення
            </button>
          </div>
        )}
      </div>

      <Modal
        isOpen={showCancel}
        onClose={() => setShowCancel(false)}
        onConfirm={handleCancel}
        title="Скасувати замовлення?"
        message="Замовлення буде скасовано, а товари повернуться на склад."
        confirmText={cancelOrder.isPending ? 'Скасовуємо...' : 'Скасувати замовлення'}
        cancelText="Ні"
        confirmDisabled={cancelOrder.isPending}
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
