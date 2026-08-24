'use client';

import Link from 'next/link';
import { ShoppingBag, Search, User, MessageCircle, ShoppingCart } from 'lucide-react';
import { useAuth } from '../lib/auth/auth-context';
import { useCart } from '../lib/cart/cart-context';

export function Header({
  searchValue,
  onSearchChange,
}: {
  searchValue: string;
  onSearchChange: (value: string) => void;
}) {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();

  return (
    <header className="sticky top-0 z-10 border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-6 py-4">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
            <ShoppingBag size={18} />
          </span>
          <span className="text-xl font-bold text-gray-900">Marketo</span>
        </Link>

        <div className="relative flex-1 max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher un produit, une marque…"
            className="w-full rounded-full border border-gray-300 bg-gray-50 py-2 pl-10 pr-4 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
          />
        </div>

        <div className="ml-auto flex items-center gap-4">
          <Link href="/messages" className="text-gray-500 hover:text-gray-700" aria-label="Messages">
            <MessageCircle size={20} />
          </Link>

          <Link href="/panier" className="relative text-gray-500 hover:text-gray-700" aria-label="Panier">
            <ShoppingCart size={20} />
            {itemCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold text-white">
                {itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="flex items-center gap-3">
              <Link href="/commandes" className="text-sm text-gray-500 hover:text-gray-700">
                Mes commandes
              </Link>
              <span className="text-sm text-gray-700">{user.firstName}</span>
              <button
                onClick={() => logout()}
                className="rounded-full border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              >
                Se déconnecter
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              <User size={16} />
              Se connecter
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
