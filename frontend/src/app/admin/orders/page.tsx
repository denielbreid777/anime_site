'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import AdminNav from '@/components/AdminNav';
import Modal from '@/components/Modal';
import Toast from '@/components/Toast';
import Skeleton from '@/components/Skeleton';
import OrderStatusBadge from '@/components/OrderStatusBadge';
import { useAdminOrders, useCurrentUser, useUpdateOrderStatus, type ApiError } from '@/lib/hooks';
import { clearToken } from '@/lib/auth';
import {
  ALLOWED_STATUS_CHANGES,
  formatDate,
  formatPrice,
  ORDER_STATUS_LABELS,
  STATUS_ACTION_LABELS,
} from '@/lib/orders';
import { AdminOrder, OrderStatus } from '@/types';

const FILTERS: (OrderStatus | 'all')[] = ['all', 'pending', 'paid', 'shipped', 'delivered', 'cancelled'];

export default function AdminOrdersPage() {
  const router = useRouter();
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const { data: orders, isLoading, error, refetch } = useAdminOrders(filter === 'all' ? undefined : filter, !!user?.is_admin);
  const updateStatus = useUpdateOrderStatus();

  const [openedOrder, setOpenedOrder] = useState<AdminOrder | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<AdminOrder | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Тільки для адміна
  useEffect(() => {
    if (!userLoading && (!user || !user.is_admin)) {
      router.push(user ? '/' : '/login?next=/admin/orders');
    }
  }, [userLoading, user, router]);

  const changeStatus = async (order: AdminOrder, status: OrderStatus) => {
    try {
      const updated = await updateStatus.mutateAsync({ id: order.id, status });
      setToast({ message: `Замовлення #${order.id}: ${ORDER_STATUS_LABELS[status]}`, type: 'success' });
      if (openedOrder?.id === order.id) setOpenedOrder(updated);
    } catch (e) {
      const err = e as ApiError;
      if (err?.status === 401) {
        clearToken();
        router.push('/login?next=/admin/orders');
        return;
      }
      setToast({ message: err?.detail || 'Не вдалося змінити статус', type: 'error' });
    }
  };

  const confirmCancel = async () => {
    if (!cancellingOrder) return;
    await changeStatus(cancellingOrder, 'cancelled');
    setCancellingOrder(null);
  };

  // Кнопки тільки для дозволених переходів
  const renderActions = (order: AdminOrder) => {
    const next = ALLOWED_STATUS_CHANGES[order.status];
    if (next.length === 0) {
      return <span className="text-sm text-[#45A29E]">—</span>;
    }
    return (
      <div className="flex flex-wrap gap-2">
        {next.map((status) =>
          status === 'cancelled' ? (
            <button
              key={status}
              onClick={(e) => {
                e.stopPropagation();
                setCancellingOrder(order);
              }}
              disabled={updateStatus.isPending}
              className="px-3 py-1 rounded bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition-colors disabled:opacity-50"
            >
              {STATUS_ACTION_LABELS[status]}
            </button>
          ) : (
            <button
              key={status}
              onClick={(e) => {
                e.stopPropagation();
                changeStatus(order, status);
              }}
              disabled={updateStatus.isPending}
              className="px-3 py-1 rounded bg-[#66FCF1] text-[#0B0C10] text-sm font-semibold hover:bg-[#45A29E] transition-colors disabled:opacity-50"
            >
              {STATUS_ACTION_LABELS[status]}
            </button>
          )
        )}
      </div>
    );
  };

  if (!user?.is_admin) {
    return (
      <div className="min-h-screen bg-[#0B0C10]">
        <Header user={user || null} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-4">
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0C10]">
      <Header user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AdminNav />
        <h1 className="text-3xl font-bold text-[#FFFFFF] mb-6">Замовлення</h1>

        {/* Фільтр за статусом */}
        <div className="flex flex-wrap gap-2 mb-6">
          {FILTERS.map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                filter === item
                  ? 'bg-[#66FCF1] text-[#0B0C10]'
                  : 'bg-[#1F2833] text-[#C5C6C7] hover:bg-[#45A29E] hover:text-[#0B0C10]'
              }`}
            >
              {item === 'all' ? 'Усі' : ORDER_STATUS_LABELS[item]}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-12">
            <p className="text-red-400 mb-4">Не вдалося завантажити замовлення</p>
            <button
              onClick={() => refetch()}
              className="px-6 py-2 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] transition-colors"
            >
              Спробувати ще
            </button>
          </div>
        ) : !orders || orders.length === 0 ? (
          <div className="bg-[#1F2833] rounded-2xl shadow-2xl py-12 text-center text-[#C5C6C7]">
            Замовлень {filter === 'all' ? '' : `зі статусом «${ORDER_STATUS_LABELS[filter]}» `}немає
          </div>
        ) : (
          <>
            {/* Таблиця на ПК */}
            <div className="hidden md:block bg-[#1F2833] rounded-2xl overflow-hidden shadow-2xl">
              <table className="w-full">
                <thead className="bg-[#0B0C10]">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-[#C5C6C7]">№</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-[#C5C6C7]">Юзер</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-[#C5C6C7]">Дата</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-[#C5C6C7]">Сума</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-[#C5C6C7]">Статус</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-[#C5C6C7]">Дії</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => setOpenedOrder(order)}
                      className="border-t border-[#45A29E] cursor-pointer hover:bg-[#0B0C10]/40 transition-colors"
                    >
                      <td className="px-6 py-4 text-[#FFFFFF] font-semibold">#{order.id}</td>
                      <td className="px-6 py-4 text-[#C5C6C7]">Користувач #{order.user_id}</td>
                      <td className="px-6 py-4 text-[#C5C6C7]">{formatDate(order.created_at)}</td>
                      <td className="px-6 py-4 text-[#66FCF1] font-semibold">{formatPrice(order.total_price)}</td>
                      <td className="px-6 py-4"><OrderStatusBadge status={order.status} /></td>
                      <td className="px-6 py-4">{renderActions(order)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Картки на телефоні */}
            <div className="md:hidden space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  onClick={() => setOpenedOrder(order)}
                  className="bg-[#1F2833] rounded-2xl shadow-2xl p-4 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-lg font-bold text-[#FFFFFF]">#{order.id}</span>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <p className="text-sm text-[#45A29E]">
                    Користувач #{order.user_id} · {formatDate(order.created_at)}
                  </p>
                  <p className="text-xl font-bold text-[#66FCF1] my-2">{formatPrice(order.total_price)}</p>
                  {renderActions(order)}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Деталі замовлення */}
      <Modal
        isOpen={openedOrder !== null}
        onClose={() => setOpenedOrder(null)}
        title={openedOrder ? `Замовлення #${openedOrder.id}` : ''}
        cancelText="Закрити"
      >
        {openedOrder && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#45A29E]">
                Користувач #{openedOrder.user_id} · {formatDate(openedOrder.created_at)}
              </span>
              <OrderStatusBadge status={openedOrder.status} />
            </div>
            <div className="divide-y divide-[#45A29E]/30">
              {openedOrder.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-4 py-2 text-sm">
                  <span className="text-[#C5C6C7]">
                    {item.product_name || 'Товар'} × {item.quantity}
                  </span>
                  <span className="text-[#C5C6C7] whitespace-nowrap">{formatPrice(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between pt-2 border-t border-[#45A29E]">
              <span className="font-semibold text-[#FFFFFF]">Разом</span>
              <span className="font-bold text-[#66FCF1]">{formatPrice(openedOrder.total_price)}</span>
            </div>
            {renderActions(openedOrder)}
          </div>
        )}
      </Modal>

      {/* Підтвердження скасування */}
      <Modal
        isOpen={cancellingOrder !== null}
        onClose={() => setCancellingOrder(null)}
        onConfirm={confirmCancel}
        title={cancellingOrder ? `Скасувати замовлення #${cancellingOrder.id}?` : ''}
        message="Замовлення буде скасовано, а товари повернуться на склад. Це не можна відмінити."
        confirmText="Скасувати замовлення"
        cancelText="Ні"
        confirmDisabled={updateStatus.isPending}
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
