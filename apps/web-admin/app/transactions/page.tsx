'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '../../components/Sidebar';
import { useAuth } from '../../lib/auth/auth-context';
import { PERMISSION_LABELS } from '../../lib/auth/permissions';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import { RotateCcw } from 'lucide-react';
import {
  ADMIN_PAYMENTS_QUERY,
  AdminPayment,
  PROVIDER_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_STYLES,
  REFUND_PAYMENT_MUTATION,
} from '../../lib/graphql/queries/payments';

const STATUS_FILTERS = ['', 'PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'REFUNDED'];
const PROVIDER_FILTERS = ['', 'ORANGE_MONEY', 'MVOLA', 'AIRTEL_MONEY', 'CARD', 'CASH_ON_DELIVERY'];

function formatPrice(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function TransactionsPage() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [providerFilter, setProviderFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await request<{ adminPayments: AdminPayment[] }>(ADMIN_PAYMENTS_QUERY, {
        status: statusFilter || undefined,
        provider: providerFilter || undefined,
      });
      setPayments(data.adminPayments);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger les transactions');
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
  }, [authLoading, user, statusFilter, providerFilter]);

  async function handleRefund(paymentId: string) {
    if (!refundReason.trim()) return;
    setBusyId(paymentId);
    try {
      await request(REFUND_PAYMENT_MUTATION, { id: paymentId, reason: refundReason });
      setRefundingId(null);
      setRefundReason('');
      await load();
    } catch (err: any) {
      setError(err.message ?? 'Échec du remboursement');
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

  if (!user.adminPermissions.includes('MANAGE_PAYMENTS')) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-700">
          Cette section nécessite la permission "{PERMISSION_LABELS['MANAGE_PAYMENTS']}".
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <h1 className="mb-1 text-2xl font-bold text-gray-900">Transactions</h1>
        <p className="mb-4 text-sm text-gray-500">
          {loading ? 'Chargement…' : `${payments.length} paiement${payments.length > 1 ? 's' : ''}`}
        </p>

        <div className="mb-4 flex gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Tous les statuts</option>
            {STATUS_FILTERS.slice(1).map((s) => (
              <option key={s} value={s}>
                {PAYMENT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Tous les moyens de paiement</option>
            {PROVIDER_FILTERS.slice(1).map((p) => (
              <option key={p} value={p}>
                {PROVIDER_LABELS[p]}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Acheteur</th>
                <th className="px-4 py-3 font-medium">Vendeur</th>
                <th className="px-4 py-3 font-medium">Moyen</th>
                <th className="px-4 py-3 font-medium">Montant</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 text-gray-500">{formatDate(p.initiatedAt)}</td>
                  <td className="px-4 py-3 text-gray-900">
                    {p.buyer.firstName} {p.buyer.lastName}
                  </td>
                  <td className="px-4 py-3 text-gray-900">
                    {p.seller.firstName} {p.seller.lastName}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{PROVIDER_LABELS[p.provider]}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{formatPrice(p.amount, p.currency)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${PAYMENT_STATUS_STYLES[p.status]}`}
                      title={p.failureReason ?? undefined}
                    >
                      {PAYMENT_STATUS_LABELS[p.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.status === 'SUCCEEDED' && (
                      <button
                        onClick={() => {
                          setRefundingId(refundingId === p.id ? null : p.id);
                          setRefundReason('');
                        }}
                        className="inline-flex items-center gap-1 text-gray-400 hover:text-red-600"
                        title="Rembourser"
                      >
                        <RotateCcw size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && payments.length === 0 && (
            <p className="p-6 text-center text-sm text-gray-500">Aucune transaction pour ces filtres.</p>
          )}
        </div>

        {refundingId && (
          <div className="mt-4 flex max-w-xl gap-2 rounded-xl border border-gray-200 bg-white p-4">
            <input
              autoFocus
              placeholder="Raison du remboursement (visible dans l'historique)"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
            <button
              onClick={() => handleRefund(refundingId)}
              disabled={busyId === refundingId || !refundReason.trim()}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-60"
            >
              Confirmer le remboursement
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
