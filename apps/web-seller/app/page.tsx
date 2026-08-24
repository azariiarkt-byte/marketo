'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag, Eye, Wallet, ClipboardList, ImageOff } from 'lucide-react';
import { Sidebar } from '../components/Sidebar';
import { StatCard } from '../components/StatCard';
import { useAuth } from '../lib/auth/auth-context';
import { useGraphQLRequest } from '../lib/graphql/use-graphql-request';
import {
  SELLER_DASHBOARD_QUERY,
  SellerDashboardData,
} from '../lib/graphql/queries/seller-dashboard';

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'En attente',
  CONFIRMED: 'Confirmée',
  IN_DELIVERY: 'En livraison',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
  DISPUTED: 'Litige',
};

const PRODUCT_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Brouillon',
  PENDING: 'En attente',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspendue',
  SOLD_OUT: 'Épuisée',
  ARCHIVED: 'Archivée',
};

function formatPrice(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}

export default function SellerDashboard() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [data, setData] = useState<SellerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    if (user.role !== 'SELLER') return; // affiche un message d'erreur, voir plus bas

    (async () => {
      setLoading(true);
      try {
        const result = await request<SellerDashboardData>(SELLER_DASHBOARD_QUERY);
        setData(result);
        setError(null);
      } catch (err: any) {
        setError(err.message ?? 'Impossible de charger le tableau de bord');
      } finally {
        setLoading(false);
      }
    })();
  }, [authLoading, user, request, router]);

  if (authLoading || (user && user.role === 'SELLER' && loading && !data)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Chargement…</p>
      </div>
    );
  }

  if (!user) return null; // redirection en cours

  if (user.role !== 'SELLER') {
    return (
      <div className="flex min-h-screen items-center justify-center px-6 text-center">
        <div>
          <p className="text-lg font-medium text-gray-900">Ce compte n'a pas accès au dashboard vendeur</p>
          <p className="mt-1 text-sm text-gray-500">Connecte-toi avec un compte vendeur pour continuer.</p>
        </div>
      </div>
    );
  }

  if (!user.store) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex flex-1 items-center justify-center px-6 text-center">
          <div>
            <p className="text-lg font-medium text-gray-900">Tu n'as pas encore de boutique</p>
            <p className="mt-1 text-sm text-gray-500">
              Crée ta boutique (mutation <code>createStore</code>) pour commencer à publier des annonces.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const products = data?.myProducts ?? [];
  const orders = data?.myOrders ?? [];
  const activeCount = products.filter((p) => p.status === 'ACTIVE').length;
  const pendingCount = products.filter((p) => p.status === 'PENDING').length;
  const revenue = orders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((sum, o) => sum + o.total, 0);
  const currency = orders[0]?.currency ?? 'MGA';

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Bonjour, {user.firstName} 👋</h1>
        <p className="mb-6 text-sm text-gray-500">Voici l'activité de {user.store.name} aujourd'hui.</p>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={ShoppingBag} label="Annonces actives" value={String(activeCount)} accent="orange" />
          <StatCard icon={Eye} label="En attente de modération" value={String(pendingCount)} accent="blue" />
          <StatCard icon={ClipboardList} label="Commandes reçues" value={String(orders.length)} accent="purple" />
          <StatCard icon={Wallet} label="Revenus (hors annulées)" value={formatPrice(revenue, currency)} accent="green" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="mb-4 font-semibold text-gray-900">Mes annonces récentes</h2>
            {products.length === 0 ? (
              <p className="text-sm text-gray-500">Aucune annonce pour l'instant.</p>
            ) : (
              <ul className="space-y-3">
                {products.slice(0, 5).map((p) => (
                  <li key={p.id} className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100">
                      {p.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.images[0].url} alt="" className="h-full w-full rounded-lg object-cover" />
                      ) : (
                        <ImageOff size={16} className="text-gray-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">{p.title}</p>
                      <p className="text-xs text-gray-500">{formatPrice(p.price, p.currency)}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                      {PRODUCT_STATUS_LABELS[p.status]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="mb-4 font-semibold text-gray-900">Commandes récentes</h2>
            {orders.length === 0 ? (
              <p className="text-sm text-gray-500">Aucune commande pour l'instant.</p>
            ) : (
              <ul className="space-y-3">
                {orders.slice(0, 5).map((o) => (
                  <li key={o.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{o.orderNumber}</p>
                      <p className="text-xs text-gray-500">{formatPrice(o.total, o.currency)}</p>
                    </div>
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                      {ORDER_STATUS_LABELS[o.status]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
