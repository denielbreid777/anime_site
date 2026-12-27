'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import AdminNav from '@/components/AdminNav';
import Modal from '@/components/Modal';
import Toast from '@/components/Toast';
import Skeleton from '@/components/Skeleton';
import SimpleBadge from '@/components/SimpleBadge';
import { useAdminUsers, useCurrentUser, useSetUserAdmin, type ApiError } from '@/lib/hooks';
import { clearToken } from '@/lib/auth';
import { User } from '@/types';

export default function AdminUsersPage() {
  const router = useRouter();
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const { data: users, isLoading, error, refetch } = useAdminUsers(!!user?.is_admin);
  const setUserAdmin = useSetUserAdmin();

  const [changingUser, setChangingUser] = useState<User | null>(null);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Тільки для адміна
  useEffect(() => {
    if (!userLoading && (!user || !user.is_admin)) {
      router.push(user ? '/' : '/login?next=/admin/users');
    }
  }, [userLoading, user, router]);

  const confirmChange = async () => {
    if (!changingUser) return;
    const makeAdmin = !changingUser.is_admin;
    try {
      await setUserAdmin.mutateAsync({ id: changingUser.id, isAdmin: makeAdmin });
      setToast({
        message: makeAdmin ? `${changingUser.username} тепер адмін` : `${changingUser.username} більше не адмін`,
        type: 'success',
      });
    } catch (e) {
      const err = e as ApiError;
      if (err?.status === 401) {
        clearToken();
        router.push('/login?next=/admin/users');
        return;
      }
      setToast({ message: err?.detail || 'Не вдалося змінити права', type: 'error' });
    } finally {
      setChangingUser(null);
    }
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

  const filteredUsers = (users ?? []).filter((item) =>
    `${item.username} ${item.email}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#0B0C10]">
      <Header user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AdminNav />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <h1 className="text-3xl font-bold text-[#FFFFFF]">Юзери</h1>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук за ім'ям або email"
            className="w-full md:w-72 px-4 py-2 rounded-lg bg-[#1F2833] border-2 border-[#45A29E] text-[#FFFFFF] focus:outline-none focus:border-[#66FCF1]"
          />
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-12">
            <p className="text-red-400 mb-4">Не вдалося завантажити юзерів</p>
            <button
              onClick={() => refetch()}
              className="px-6 py-2 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] transition-colors"
            >
              Спробувати ще
            </button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="bg-[#1F2833] rounded-2xl shadow-2xl py-12 text-center text-[#C5C6C7]">Нікого не знайдено</div>
        ) : (
          <div className="bg-[#1F2833] rounded-2xl overflow-hidden shadow-2xl divide-y divide-[#45A29E]">
            {filteredUsers.map((item) => {
              const isMe = item.id === user.id;
              return (
                <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <span className="text-[#FFFFFF] font-semibold truncate">{item.username}</span>
                      {item.is_admin && <SimpleBadge text="Адмін" color="#66FCF1" />}
                      {isMe && <span className="text-xs text-[#45A29E]">(це ви)</span>}
                    </div>
                    <p className="text-sm text-[#45A29E] truncate">
                      #{item.id} · {item.email}
                    </p>
                  </div>
                  {!isMe && (
                    <button
                      onClick={() => setChangingUser(item)}
                      disabled={setUserAdmin.isPending}
                      className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 ${
                        item.is_admin
                          ? 'border-2 border-red-500 text-red-400 hover:bg-red-900'
                          : 'bg-[#66FCF1] text-[#0B0C10] hover:bg-[#45A29E]'
                      }`}
                    >
                      {item.is_admin ? 'Забрати права' : 'Зробити адміном'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        isOpen={changingUser !== null}
        onClose={() => setChangingUser(null)}
        onConfirm={confirmChange}
        title={changingUser?.is_admin ? 'Забрати права адміна?' : 'Зробити адміном?'}
        message={
          changingUser?.is_admin
            ? `${changingUser.username} більше не зможе керувати аніме, товарами, замовленнями і юзерами.`
            : `${changingUser?.username} зможе керувати аніме, товарами, замовленнями і юзерами.`
        }
        confirmText={changingUser?.is_admin ? 'Забрати права' : 'Зробити адміном'}
        confirmVariant={changingUser?.is_admin ? 'danger' : 'primary'}
        confirmDisabled={setUserAdmin.isPending}
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
