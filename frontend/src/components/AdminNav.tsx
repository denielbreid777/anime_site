'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ADMIN_LINKS = [
  { href: '/admin/anime', label: 'Аніме' },
  { href: '/admin/products', label: 'Товари' },
  { href: '/admin/orders', label: 'Замовлення' },
  { href: '/admin/users', label: 'Юзери' },
];

export default function AdminNav() {
  const pathname = usePathname() || '';

  return (
    <nav className="flex flex-wrap gap-2 mb-8">
      {ADMIN_LINKS.map((link) => {
        const isActive = pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
              isActive
                ? 'bg-[#66FCF1] text-[#0B0C10]'
                : 'bg-[#1F2833] text-[#C5C6C7] hover:bg-[#45A29E] hover:text-[#0B0C10]'
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
