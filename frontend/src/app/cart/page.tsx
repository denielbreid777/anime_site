'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Modal from '@/components/Modal';
import Toast from '@/components/Toast';
import Skeleton from '@/components/Skeleton';
import ImagePlaceholder from '@/components/ImagePlaceholder';
import { useCart, useCreateOrder, useCurrentUser, useDeleteCartItem, useUpdateCartItem, type ApiError } from '@/lib/hooks';
import { clearToken } from '@/lib/auth';
import { formatPrice } from '@/lib/orders';
import { CartItem } from '@/types';

export default function CartPage() {
  const router = useRouter();
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const { data: cart, isLoading, error, refetch } = useCart(user?.id);
  const updateItem = useUpdateCartItem();
  const deleteItem = useDeleteCartItem();
  const createOrder = useCreateOrder();

  const [showCheckout, setShowCheckout] = useState(false);
  const [removingItem, setRemovingItem] = useState<CartItem | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Кошик тільки для залогінених
  useEffect(() => {
    if (!userLoading && !user) {
      router.push('/login?next=/cart');
    }
  }, [userLoading, user, router]);

  const handleError = (err: ApiError, fallback: string) => {
    if (err?.status === 401) {
      clearToken();
      router.push('/login?next=/cart');
      return;
    }
    setToast({ message: err?.detail === 'Not enough stock' ? 'Стільки немає на складі' : err?.detail || fallback, type: 'error' });
  };

  const changeQuantity = async (item: CartItem, quantity: number) => {
    if (quantity < 1 || quantity > item.product_stock) return;
    try {
      await updateItem.mutateAsync({ itemId: item.id, quantity });
    } catch (e) {
      const err = e as ApiError;
      handleError(err, 'Не вдалося змінити кількість');
    }
  };

  const removeItem = async () => {
    if (!removingItem) return;
    try {
      await deleteItem.mutateAsync(removingItem.id);
      setToast({ message: 'Товар прибрано з кошика', type: 'success' });
    } catch (e) {
      const err = e as ApiError;
      handleError(err, 'Не вдалося прибрати товар');
    } finally {
      setRemovingItem(null);
    }
  };

  const checkout = async () => {
    try {
      const order = await createOrder.mutateAsync();
      setShowCheckout(false);
      router.push(`/orders/${order.id}?created=1`);
    } catch (e) {
      const err = e as ApiError;
      setShowCheckout(false);
      handleError(err, 'Не вдалося оформити замовлення');
    }
  };

  const items = cart?.items ?? [];
  const isBusy = updateItem.isPending || deleteItem.isPending;

  return (
    <div className="min-h-screen bg-[#0B0C10]">
      <Header user={user || null} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl md:text-4xl font-bold text-[#FFFFFF] mb-8">Кошик</h1>

        {userLoading || isLoading || !user ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-32 w-full rounded-2xl" />
              ))}
            </div>
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        ) : error ? (
          <div className="text-center py-16">
            <p className="text-red-400 mb-4">Не вдалося завантажити кошик</p>
            <button
              onClick={() => refetch()}
              className="px-6 py-2 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] transition-colors"
            >
              Спробувати ще
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-[#1F2833] rounded-2xl shadow-2xl py-16 px-6 text-center">
            <svg className="w-16 h-16 mx-auto text-[#45A29E] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <h2 className="text-2xl font-bold text-[#FFFFFF] mb-2">Кошик порожній</h2>
            <p className="text-[#C5C6C7] mb-6">Подивіться фігурки й мерч улюблених аніме</p>
            <Link
              href="/shop"
              className="inline-block px-6 py-3 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] hover:shadow-[0_0_20px_rgba(102,252,241,0.4)] transition-all"
            >
              До магазину
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Товари */}
            <div className="lg:col-span-2 space-y-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#1F2833] rounded-2xl shadow-2xl p-4 flex gap-4 hover:shadow-[0_0_25px_rgba(69,162,158,0.25)] transition-shadow"
                >
                  <Link href={`/shop/${item.product_id}`} className="w-24 h-28 sm:w-28 sm:h-32 flex-shrink-0 rounded-xl overflow-hidden bg-[#0B0C10]">
                    {item.product_image_url ? (
                      <img src={item.product_image_url} alt={item.product_name} className="w-full h-full object-cover hover:scale-105 transition-transform" />
                    ) : (
                      <ImagePlaceholder className="w-full h-full" text="" />
                    )}
                  </Link>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex justify-between gap-4">
                      <div className="min-w-0">
                        <Link href={`/shop/${item.product_id}`} className="text-lg font-semibold text-[#FFFFFF] hover:text-[#66FCF1] transition-colors line-clamp-2">
                          {item.product_name}
                        </Link>
                        <p className="text-sm text-[#45A29E] mt-1">{formatPrice(item.product_price)} за шт.</p>
                      </div>
                      <p className="text-lg font-bold text-[#66FCF1] whitespace-nowrap">
                        {formatPrice(item.product_price * item.quantity)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 mt-3">
                      <div className="flex items-center rounded-lg border-2 border-[#45A29E] overflow-hidden">
                        <button
                          onClick={() => changeQuantity(item, item.quantity - 1)}
                          disabled={isBusy || item.quantity <= 1}
                          className="w-9 h-9 text-[#C5C6C7] hover:bg-[#45A29E] hover:text-[#0B0C10] transition-colors disabled:opacity-40"
                          aria-label="Менше"
                        >
                          −
                        </button>
                        <span className="w-10 text-center text-[#FFFFFF] font-semibold">{item.quantity}</span>
                        <button
                          onClick={() => changeQuantity(item, item.quantity + 1)}
                          disabled={isBusy || item.quantity >= item.product_stock}
                          className="w-9 h-9 text-[#C5C6C7] hover:bg-[#45A29E] hover:text-[#0B0C10] transition-colors disabled:opacity-40"
                          aria-label="Більше"
                        >
                          +
                        </button>
                      </div>
                      {item.quantity >= item.product_stock && (
                        <span className="hidden sm:inline text-xs text-[#f59e0b]">Більше немає на складі</span>
                      )}
                      <button
                        onClick={() => setRemovingItem(item)}
                        disabled={isBusy}
                        className="text-sm text-red-400 hover:text-red-300 transition-colors"
                      >
                        Прибрати
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Підсумок: на ПК "липне" справа */}
            <div className="bg-[#1F2833] rounded-2xl shadow-2xl p-6 lg:sticky lg:top-6">
              <h2 className="text-xl font-bold text-[#FFFFFF] mb-4">Підсумок</h2>
              <div className="space-y-3 text-[#C5C6C7]">
                <div className="flex justify-between">
                  <span>Товарів</span>
                  <span>{cart?.total_quantity} шт.</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#45A29E]/40">
                  <span className="text-lg font-semibold text-[#FFFFFF]">Разом</span>
                  <span className="text-2xl font-bold text-[#66FCF1]">{formatPrice(cart?.total_price ?? 0)}</span>
                </div>
              </div>
              <button
                onClick={() => setShowCheckout(true)}
                disabled={isBusy}
                className="w-full mt-6 py-4 rounded-lg bg-[#66FCF1] text-[#0B0C10] text-lg font-bold hover:bg-[#45A29E] hover:shadow-[0_0_25px_rgba(102,252,241,0.45)] transition-all disabled:opacity-60"
              >
                Оформити замовлення
              </button>
              <Link href="/shop" className="block text-center mt-4 text-sm text-[#45A29E] hover:text-[#66FCF1] transition-colors">
                ← Продовжити покупки
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Підтвердження замовлення */}
      <Modal
        isOpen={showCheckout}
        onClose={() => setShowCheckout(false)}
        onConfirm={checkout}
        title="Оформити замовлення?"
        confirmText={createOrder.isPending ? 'Оформлюємо...' : 'Оформити'}
        cancelText="Назад"
        confirmVariant="primary"
        confirmDisabled={createOrder.isPending}
      >
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="flex justify-between gap-4 text-sm text-[#C5C6C7]">
              <span className="truncate">{item.product_name} × {item.quantity}</span>
              <span className="whitespace-nowrap">{formatPrice(item.product_price * item.quantity)}</span>
            </div>
          ))}
          <div className="flex justify-between pt-3 mt-2 border-t border-[#45A29E]/40">
            <span className="font-semibold text-[#FFFFFF]">Разом</span>
            <span className="font-bold text-[#66FCF1]">{formatPrice(cart?.total_price ?? 0)}</span>
          </div>
        </div>
      </Modal>

      {/* Прибрати товар */}
      <Modal
        isOpen={removingItem !== null}
        onClose={() => setRemovingItem(null)}
        onConfirm={removeItem}
        title="Прибрати товар?"
        message={removingItem ? `«${removingItem.product_name}» буде прибрано з кошика.` : ''}
        confirmText="Прибрати"
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
