'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { User } from '@/types';
import { useCart } from '@/lib/hooks';

interface HeaderProps {
  user: User | null;
}

export default function Header({ user }: HeaderProps) {
  const pathname = usePathname();
  const currentPath = pathname || '/';
  const { data: cart } = useCart(user?.id);
  const cartCount = user ? cart?.total_quantity ?? 0 : 0;

  return (
    <header className="bg-[#1F2833] border-b border-[#45A29E]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-6">
            <Link href="/" className="flex items-center space-x-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-[#0B0C10]">
                <span className="text-xl font-bold text-[#66FCF1]">A</span>
              </div>
              <span className="hidden sm:inline text-xl font-bold text-[#C5C6C7]">AnimeSocial</span>
            </Link>
            <nav className="hidden md:flex items-center space-x-4">
              <Link href="/anime" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">
                Anime
              </Link>
              <Link href="/posts" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">
                Posts
              </Link>
              <Link href="/shop" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">
                Магазин
              </Link>
              {user && (
                <Link href="/orders" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">
                  Мої замовлення
                </Link>
              )}
              {user?.is_admin && (
                <Link href="/admin/orders" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">
                  Адмінка
                </Link>
              )}
            </nav>
          </div>
          <div className="flex items-center space-x-3 sm:space-x-4">
            {user ? (
              <>
                <Link href="/posts/new" className="hidden sm:inline-block px-4 py-2 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] transition-colors">
                  Створити пост
                </Link>
                {user?.is_admin && (
                  <Link href="/admin/anime" className="hidden lg:inline-block px-4 py-2 rounded-lg border-2 border-[#66FCF1] text-[#66FCF1] font-semibold hover:bg-[#66FCF1] hover:text-[#0B0C10] transition-colors">
                    Створити аніме
                  </Link>
                )}
                <Link
                  href="/cart"
                  className="relative p-2 text-[#C5C6C7] hover:text-[#66FCF1] transition-colors"
                  aria-label="Кошик"
                  title="Кошик"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  {cartCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#66FCF1] text-[#0B0C10] text-xs font-bold flex items-center justify-center">
                      {cartCount > 99 ? '99+' : cartCount}
                    </span>
                  )}
                </Link>
                <Link href="/profile" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">
                  Профіль
                </Link>
              </>
            ) : (
              <>
                <Link href={`/login?next=${encodeURIComponent(currentPath)}`} className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">
                  Увійти
                </Link>
                <Link href="/register" className="px-4 py-2 rounded-lg bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] transition-colors">
                  Реєстрація
                </Link>
              </>
            )}
          </div>
        </div>
        <nav className="md:hidden flex gap-4 overflow-x-auto pb-3 -mt-1 text-sm whitespace-nowrap">
          <Link href="/anime" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">Anime</Link>
          <Link href="/posts" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">Posts</Link>
          <Link href="/shop" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">Магазин</Link>
          {user && (
            <>
              <Link href="/orders" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">Мої замовлення</Link>
              <Link href="/posts/new" className="text-[#66FCF1] hover:text-[#45A29E] transition-colors">+ Пост</Link>
            </>
          )}
          {user?.is_admin && (
            <Link href="/admin/orders" className="text-[#C5C6C7] hover:text-[#66FCF1] transition-colors">Адмінка</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
