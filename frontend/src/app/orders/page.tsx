'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Skeleton from '@/components/Skeleton';
import OrderStatusBadge from '@/components/OrderStatusBadge';
import { useCurrentUser, useOrders } from '@/lib/hooks';
import { formatDate, formatPrice } from '@/lib/orders';

export default function OrdersPage() {
  const router = useRouter();
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const { data: orders, isLoading, error, refetch } = useOrders();

  useEffect(() => {
    if (!userLoading && !user) {
      router.push('/login?next=/orders');
    }
  }, [userLoading, user, router]);

  return (
    <div className="min-h-screen bg-[#0B0C10]">
      <Header user={user || null} />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl md:text-4xl font-bold text-[#FFFFFF] mb-8">Мої замовлення</h1>

        {userLoading || isLoading || !user ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-16">
            <p className="text-red-400 mb-4">Не вдалося завантажити замовлення</p>
            <button
              onClick={() => refetch()}
              className="px-6 py-2 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] transition-colors"
            >
              Спробувати ще
            </button>
          </div>
        ) : !orders || orders.length === 0 ? (
          <div className="bg-[#1F2833] rounded-2xl shadow-2xl py-16 px-6 text-center">
            <h2 className="text-2xl font-bold text-[#FFFFFF] mb-2">Замовлень поки немає</h2>
            <p className="text-[#C5C6C7] mb-6">Коли ви щось замовите, воно з&apos;явиться тут</p>
            <Link
              href="/shop"
              className="inline-block px-6 py-3 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] transition-colors"
            >
              До магазину
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const itemsCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
              return (
                <Link
                  key={order.id}
                  href={`/orders/${order.id}`}
                  className="block bg-[#1F2833] rounded-2xl shadow-2xl p-6 hover:shadow-[0_0_25px_rgba(102,252,241,0.2)] hover:-translate-y-0.5 transition-all"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-lg font-bold text-[#FFFFFF]">Замовлення #{order.id}</span>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="text-sm text-[#45A29E]">
                        {formatDate(order.created_at)} · {itemsCount} шт.
                      </p>
                      <p className="text-sm text-[#C5C6C7] mt-1 line-clamp-1">
                        {order.items.map((item) => item.product_name || 'Товар').join(', ')}
                      </p>
                    </div>
                    <span className="text-2xl font-bold text-[#66FCF1] whitespace-nowrap">
                      {formatPrice(order.total_price)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
