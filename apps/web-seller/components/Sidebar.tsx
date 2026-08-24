'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingBag,
  MessageCircle,
  ClipboardList,
  Wallet,
  BarChart3,
  Star,
  Heart,
  Store,
  Settings,
  Headset,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../lib/auth/auth-context';

// Seuls "Tableau de bord" et "Mes annonces" mènent quelque part pour l'instant —
// les autres écrans suivent le même pattern (voir README) mais n'existent pas encore.
const NAV_ITEMS = [
  { label: 'Tableau de bord', icon: LayoutDashboard, href: '/' },
  { label: 'Mes annonces', icon: ShoppingBag, href: '/annonces' },
  { label: 'Conversations', icon: MessageCircle, href: '/messages' },
  { label: 'Commandes / Ventes', icon: ClipboardList, href: null },
  { label: 'Mes revenus', icon: Wallet, href: null },
  { label: 'Statistiques', icon: BarChart3, href: null },
  { label: 'Avis clients', icon: Star, href: null },
  { label: 'Favoris', icon: Heart, href: null },
  { label: 'Boutique', icon: Store, href: '/verification' },
];

export function Sidebar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-gray-200 bg-white">
      <div className="flex items-center gap-2 border-b border-gray-200 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
          <ShoppingBag size={18} />
        </span>
        <span className="text-lg font-bold text-gray-900">Marketo</span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map(({ label, icon: Icon, href }) => {
          const active = href !== null && (href === '/' ? pathname === '/' : pathname.startsWith(href));
          const content = (
            <>
              <Icon size={18} />
              {label}
            </>
          );
          const className = `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
            active ? 'bg-brand-50 font-medium text-brand-700' : href ? 'text-gray-600 hover:bg-gray-50' : 'cursor-not-allowed text-gray-400'
          }`;

          return href ? (
            <Link key={label} href={href} className={className}>
              {content}
            </Link>
          ) : (
            <div key={label} title="Pas encore disponible" className={className}>
              {content}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-gray-200 p-3">
        <div className="mb-2 flex items-center gap-2 rounded-lg px-3 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-600">
            {user?.firstName?.[0]}
            {user?.lastName?.[0]}
          </div>
          <div className="overflow-hidden">
            <p className="truncate text-sm font-medium text-gray-900">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="truncate text-xs text-gray-500">{user?.store?.name ?? 'Sans boutique'}</p>
          </div>
        </div>
        <button
          onClick={() => logout()}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-700"
        >
          <LogOut size={18} />
          Se déconnecter
        </button>
        <div className="mt-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-400">
          <Headset size={18} />
          Support
        </div>
        <div className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-400">
          <Settings size={18} />
          Paramètres
        </div>
      </div>
    </aside>
  );
}
