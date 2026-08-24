'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { PackageSearch } from 'lucide-react';
import { Header } from '../../components/Header';
import { useAuth } from '../../lib/auth/auth-context';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import {
  MY_ORDERS_QUERY,
  MyOrdersData,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from '../../lib/graphql/queries/orders';

function formatPrice(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [data, setData] = useState<MyOrdersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    (async () => {
      setLoading(true);
      try {
        const result = await request<MyOrdersData>(MY_ORDERS_QUERY);
        setData(result);
        setError(null);
      } catch (err: any) {
        setError(err.message ?? 'Impossible de charger tes commandes');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  if (authLoading || (user && loading && !data)) {
    return (
      <div className="min-h-screen">
        <Header searchValue="" onSearchChange={() => router.push('/')} />
        <p className="p-8 text-gray-500">Chargement…</p>
      </div>
    );
  }

  if (!user) return null;

  const orders = data?.myOrders ?? [];

  return (
    <div className="min-h-screen">
      <Header searchValue="" onSearchChange={() => router.push('/')} />

      <main className="mx-auto max-w-3xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">Mes commandes</h1>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {orders.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gray-300 py-16 text-center">
            <PackageSearch className="text-gray-300" size={40} />
            <p className="text-gray-500">Tu n'as pas encore passé de commande.</p>
            <Link href="/" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              Parcourir les annonces
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <Link
                key={order.id}
                href={`/commandes/${order.id}`}
                className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4 hover:shadow-sm"
              >
                <div>
                  <p className="font-medium text-gray-900">{order.orderNumber}</p>
                  <p className="text-sm text-gray-500">
                    {order.items.length} article{order.items.length > 1 ? 's' : ''} · {formatDate(order.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-gray-900">{formatPrice(order.total, order.currency)}</span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${ORDER_STATUS_STYLES[order.status]}`}
                  >
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
