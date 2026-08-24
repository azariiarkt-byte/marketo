'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImageOff, ShieldOff, CheckCheck } from 'lucide-react';
import { Sidebar } from '../../components/Sidebar';
import { useAuth } from '../../lib/auth/auth-context';
import { PERMISSION_LABELS } from '../../lib/auth/permissions';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import {
  REPORTS_QUERY,
  Report,
  RESOLVE_REPORT_MUTATION,
  DISMISS_REPORT_MUTATION,
  REPORT_REASON_LABELS,
} from '../../lib/graphql/queries/moderation';

export default function ReportsPage() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await request<{ adminReports: Report[] }>(REPORTS_QUERY);
      setReports(data.adminReports);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger les signalements');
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

  async function handleResolve(id: string, alsoSuspendProduct: boolean) {
    setBusyId(id);
    try {
      await request(RESOLVE_REPORT_MUTATION, { id, alsoSuspendProduct });
      await load();
    } catch (err: any) {
      setError(err.message ?? 'Échec de la résolution');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDismiss(id: string) {
    setBusyId(id);
    try {
      await request(DISMISS_REPORT_MUTATION, { id });
      await load();
    } catch (err: any) {
      setError(err.message ?? "Échec de l'annulation");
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
        <h1 className="text-2xl font-bold text-gray-900">Signalements</h1>
        <p className="mb-6 text-sm text-gray-500">
          {loading ? 'Chargement…' : `${reports.length} signalement${reports.length > 1 ? 's' : ''} ouvert${reports.length > 1 ? 's' : ''}`}
        </p>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {!loading && reports.length === 0 && <p className="text-gray-500">Aucun signalement en attente 🎉</p>}

        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gray-100">
                  {r.product.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.product.images[0].url} alt="" className="h-full w-full rounded-lg object-cover" />
                  ) : (
                    <ImageOff size={18} className="text-gray-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-gray-900">{r.product.title}</p>
                  <p className="text-sm text-gray-500">
                    Signalé par {r.reportedBy.firstName} {r.reportedBy.lastName} — {REPORT_REASON_LABELS[r.reason] ?? r.reason}
                  </p>
                  {r.details && <p className="mt-1 text-sm text-gray-600">« {r.details} »</p>}
                </div>
              </div>

              <div className="mt-3 flex gap-2 border-t border-gray-100 pt-3">
                <button
                  onClick={() => handleResolve(r.id, true)}
                  disabled={busyId === r.id}
                  className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
                >
                  <ShieldOff size={15} />
                  Suspendre l'annonce
                </button>
                <button
                  onClick={() => handleResolve(r.id, false)}
                  disabled={busyId === r.id}
                  className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <CheckCheck size={15} />
                  Résoudre sans suspendre
                </button>
                <button
                  onClick={() => handleDismiss(r.id)}
                  disabled={busyId === r.id}
                  className="ml-auto rounded-lg px-3 py-2 text-sm text-gray-400 hover:text-gray-600"
                >
                  Ignorer le signalement
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
