'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Store,
  ShieldCheck,
  KeyRound,
  Package,
  Tags,
  Flag,
  MessageSquareWarning,
  MessagesSquare,
  Bell,
  CreditCard,
  Settings,
  Lock,
  Activity,
  LogOut,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../lib/auth/auth-context';

// Seuls "Tableau de bord", "Produits / Annonces", "Signalements", "KYC &
// Vérifications", "Utilisateurs", "Rôles & Permissions", "Catégories" et
// "Transactions" mènent quelque part — le reste suit le même pattern (voir README).
// "permission" : si présent, le lien est grisé pour un admin qui ne l'a pas,
// même si l'écran existe (cohérent avec le contrôle fait dans chaque page).
const NAV_GROUPS = [
  {
    title: 'Général',
    items: [{ label: 'Tableau de bord', icon: LayoutDashboard, href: '/', permission: null }],
  },
  {
    title: 'Gestion des utilisateurs',
    items: [
      { label: 'Utilisateurs', icon: Users, href: '/utilisateurs', permission: 'MANAGE_USERS' },
      { label: 'Vendeurs', icon: Store, href: null, permission: null },
      { label: 'KYC & Vérifications', icon: ShieldCheck, href: '/verifications', permission: 'VERIFY_KYC' },
      // Même écran que "Utilisateurs" : changer le rôle s'y fait déjà, pas
      // besoin d'un système de permissions séparé pour un MVP à 3 rôles fixes.
      { label: 'Rôles & Permissions', icon: KeyRound, href: '/utilisateurs', permission: 'MANAGE_USERS' },
    ],
  },
  {
    title: 'Gestion des annonces',
    items: [
      { label: 'Produits / Annonces', icon: Package, href: '/annonces', permission: 'MODERATE_CONTENT' },
      { label: 'Catégories', icon: Tags, href: '/categories', permission: 'MANAGE_CATEGORIES' },
      { label: 'Signalements', icon: Flag, href: '/signalements', permission: 'MODERATE_CONTENT' },
      { label: 'Commentaires', icon: MessageSquareWarning, href: null, permission: null },
    ],
  },
  {
    title: 'Communication',
    items: [
      { label: 'Conversations', icon: MessagesSquare, href: null, permission: null },
      { label: 'Notifications', icon: Bell, href: null, permission: null },
    ],
  },
  {
    title: 'Gestion des commandes',
    items: [{ label: 'Transactions', icon: CreditCard, href: '/transactions', permission: 'MANAGE_PAYMENTS' }],
  },
  {
    title: 'Paramètres',
    items: [
      { label: 'Paramètres généraux', icon: Settings, href: null, permission: null },
      { label: 'Sécurité', icon: Lock, href: null, permission: null },
      { label: "Logs d'activité", icon: Activity, href: null, permission: null },
    ],
  },
];

export function Sidebar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-gray-200 bg-white">
      <div className="flex items-center gap-2 border-b border-gray-200 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
          <ShoppingBag size={18} />
        </span>
        <span className="text-lg font-bold text-gray-900">Marketo</span>
      </div>

      <nav className="flex-1 space-y-5 px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-gray-400">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map(({ label, icon: Icon, href, permission }) => {
                const hasPermission = !permission || (user?.adminPermissions ?? []).includes(permission);
                const usableHref = href && hasPermission ? href : null;
                const active = usableHref !== null && (usableHref === '/' ? pathname === '/' : pathname.startsWith(usableHref));
                const content = (
                  <>
                    <Icon size={17} />
                    {label}
                  </>
                );
                const className = `flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                  active
                    ? 'bg-brand-50 font-medium text-brand-700'
                    : usableHref
                      ? 'text-gray-600 hover:bg-gray-50'
                      : 'cursor-not-allowed text-gray-400'
                }`;
                const title = !href ? 'Pas encore disponible' : !hasPermission ? `Permission requise: ${permission}` : undefined;

                return usableHref ? (
                  <Link key={label} href={usableHref} className={className}>
                    {content}
                  </Link>
                ) : (
                  <div key={label} title={title} className={className}>
                    {content}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-gray-200 p-3">
        <div className="mb-2 flex items-center gap-2 rounded-lg px-3 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-800 text-xs font-semibold text-white">
            {user?.firstName?.[0]}
            {user?.lastName?.[0]}
          </div>
          <div className="overflow-hidden">
            <p className="truncate text-sm font-medium text-gray-900">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="truncate text-xs text-gray-500">Administrateur</p>
          </div>
        </div>
        <button
          onClick={() => logout()}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-700"
        >
          <LogOut size={18} />
          Déconnexion
        </button>
      </div>
    </aside>
  );
}
