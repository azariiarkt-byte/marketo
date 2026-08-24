'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImageOff, Check, X } from 'lucide-react';
import { Sidebar } from '../../components/Sidebar';
import { useAuth } from '../../lib/auth/auth-context';
import { PERMISSION_LABELS } from '../../lib/auth/permissions';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import {
  PENDING_PRODUCTS_QUERY,
  PendingProduct,
  APPROVE_PRODUCT_MUTATION,
  REJECT_PRODUCT_MUTATION,
} from '../../lib/graphql/queries/moderation';

function formatPrice(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}

export default function ProductModerationPage() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [products, setProducts] = useState<PendingProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  async function load() {
    setLoading(true);
    try {
      const data = await request<{ adminPendingProducts: PendingProduct[] }>(PENDING_PRODUCTS_QUERY);
      setProducts(data.adminPendingProducts);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger les annonces en attente');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    if (user.role !== 'ADMIN') return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  async function handleApprove(id: string) {
    setBusyId(id);
    try {
      await request(APPROVE_PRODUCT_MUTATION, { id });
      await load();
    } catch (err: any) {
      setError(err.message ?? "Échec de l'approbation");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(id: string) {
    if (!rejectReason.trim()) return;
    setBusyId(id);
    try {
      await request(REJECT_PRODUCT_MUTATION, { id, input: { reason: rejectReason } });
      setRejectingId(null);
      setRejectReason('');
      await load();
    } catch (err: any) {
      setError(err.message ?? 'Échec du rejet');
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || !user) return null;

  if (user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-700">Accès réservé aux administrateurs.</main>
      </div>
    );
  }

  if (!user.adminPermissions.includes('MODERATE_CONTENT')) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-700">
          Cette section nécessite la permission "{PERMISSION_LABELS['MODERATE_CONTENT']}".
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Modération des annonces</h1>
        <p className="mb-6 text-sm text-gray-500">
          {loading ? 'Chargement…' : `${products.length} annonce${products.length > 1 ? 's' : ''} en attente`}
        </p>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {!loading && products.length === 0 && (
          <p className="text-gray-500">Rien à modérer pour l'instant 🎉</p>
        )}

        <div className="space-y-3">
          {products.map((p) => (
            <div key={p.id} className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gray-100">
                  {p.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.images[0].url} alt="" className="h-full w-full rounded-lg object-cover" />
                  ) : (
                    <ImageOff size={18} className="text-gray-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-gray-900">{p.title}</p>
                  <p className="text-sm text-gray-500">
                    {formatPrice(p.price, p.currency)} · {p.category.name} · {p.stock} en stock
                  </p>
                </div>
                <button
                  onClick={() => handleApprove(p.id)}
                  disabled={busyId === p.id}
                  className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60"
                >
                  <Check size={15} />
                  Approuver
                </button>
                <button
                  onClick={() => setRejectingId(rejectingId === p.id ? null : p.id)}
                  className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <X size={15} />
                  Rejeter
                </button>
              </div>

              {rejectingId === p.id && (
                <div className="mt-3 flex gap-2 border-t border-gray-100 pt-3">
                  <input
                    autoFocus
                    placeholder="Raison du rejet (visible par le vendeur)"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                  />
                  <button
                    onClick={() => handleReject(p.id)}
                    disabled={busyId === p.id || !rejectReason.trim()}
                    className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-60"
                  >
                    Confirmer le rejet
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
