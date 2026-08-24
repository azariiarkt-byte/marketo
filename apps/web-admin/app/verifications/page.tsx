'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, X, ImageOff } from 'lucide-react';
import { Sidebar } from '../../components/Sidebar';
import { useAuth } from '../../lib/auth/auth-context';
import { PERMISSION_LABELS } from '../../lib/auth/permissions';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import {
  PENDING_STORES_QUERY,
  PendingStore,
  VERIFY_STORE_MUTATION,
  REJECT_STORE_MUTATION,
  PENDING_DOCUMENTS_QUERY,
  PendingDocument,
  APPROVE_DOCUMENT_MUTATION,
  REJECT_DOCUMENT_MUTATION,
  DOCUMENT_TYPE_LABELS,
} from '../../lib/graphql/queries/moderation';

export default function StoreVerificationPage() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [stores, setStores] = useState<PendingStore[]>([]);
  const [documents, setDocuments] = useState<PendingDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingStoreId, setRejectingStoreId] = useState<string | null>(null);
  const [rejectingDocId, setRejectingDocId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [storesData, docsData] = await Promise.all([
        request<{ adminPendingStores: PendingStore[] }>(PENDING_STORES_QUERY),
        request<{ adminPendingDocuments: PendingDocument[] }>(PENDING_DOCUMENTS_QUERY),
      ]);
      setStores(storesData.adminPendingStores);
      setDocuments(docsData.adminPendingDocuments);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger les données de vérification');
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

  async function handleVerifyStore(id: string) {
    setBusyId(id);
    try {
      await request(VERIFY_STORE_MUTATION, { id });
      await load();
    } catch (err: any) {
      setError(err.message ?? 'Échec de la vérification');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectStore(id: string) {
    if (!rejectReason.trim()) return;
    setBusyId(id);
    try {
      await request(REJECT_STORE_MUTATION, { id, input: { reason: rejectReason } });
      setRejectingStoreId(null);
      setRejectReason('');
      await load();
    } catch (err: any) {
      setError(err.message ?? 'Échec du rejet');
    } finally {
      setBusyId(null);
    }
  }

  async function handleApproveDocument(id: string) {
    setBusyId(id);
    try {
      await request(APPROVE_DOCUMENT_MUTATION, { id });
      await load();
    } catch (err: any) {
      setError(err.message ?? "Échec de l'approbation du document");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectDocument(id: string) {
    if (!rejectReason.trim()) return;
    setBusyId(id);
    try {
      await request(REJECT_DOCUMENT_MUTATION, { id, input: { reason: rejectReason } });
      setRejectingDocId(null);
      setRejectReason('');
      await load();
    } catch (err: any) {
      setError(err.message ?? 'Échec du rejet du document');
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

  if (!user.adminPermissions.includes('VERIFY_KYC')) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-700">
          Cette section nécessite la permission "{PERMISSION_LABELS['VERIFY_KYC']}".
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Vérification des vendeurs</h1>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {/* Documents KYC */}
        <section className="mb-8">
          <h2 className="mb-1 font-semibold text-gray-900">Documents à examiner</h2>
          <p className="mb-3 text-sm text-gray-500">
            {loading ? 'Chargement…' : `${documents.length} document${documents.length > 1 ? 's' : ''} en attente`}
          </p>

          {!loading && documents.length === 0 && (
            <p className="text-sm text-gray-500">Rien à examiner pour l'instant 🎉</p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {documents.map((doc) => (
              <div key={doc.id} className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="mb-3 flex gap-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                    {doc.fileUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={doc.fileUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <ImageOff size={18} className="text-gray-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900">{DOCUMENT_TYPE_LABELS[doc.type] ?? doc.type}</p>
                    <p className="truncate text-xs text-gray-500">
                      {doc.owner.firstName} {doc.owner.lastName} · {doc.owner.email}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleApproveDocument(doc.id)}
                    disabled={busyId === doc.id}
                    className="flex-1 rounded-lg bg-green-600 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60"
                  >
                    Approuver
                  </button>
                  <button
                    onClick={() => {
                      setRejectingDocId(rejectingDocId === doc.id ? null : doc.id);
                      setRejectReason('');
                    }}
                    className="flex-1 rounded-lg border border-gray-300 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
                  >
                    Rejeter
                  </button>
                </div>

                {rejectingDocId === doc.id && (
                  <div className="mt-2 flex gap-2">
                    <input
                      autoFocus
                      placeholder="Raison (ex: photo floue)"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      className="flex-1 rounded-lg border border-gray-300 px-2 py-1.5 text-xs outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    />
                    <button
                      onClick={() => handleRejectDocument(doc.id)}
                      disabled={busyId === doc.id || !rejectReason.trim()}
                      className="rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-60"
                    >
                      OK
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Boutiques */}
        <section>
          <h2 className="mb-1 font-semibold text-gray-900">Boutiques</h2>
          <p className="mb-1 text-sm text-gray-500">
            {loading ? 'Chargement…' : `${stores.length} boutique${stores.length > 1 ? 's' : ''} en attente`}
          </p>
          <p className="mb-3 text-xs text-gray-400">
            Vérifie les documents ci-dessus avant de valider la boutique.
          </p>

          {!loading && stores.length === 0 && <p className="text-sm text-gray-500">Aucune boutique en attente 🎉</p>}

          <div className="space-y-3">
            {stores.map((s) => (
              <div key={s.id} className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900">{s.name}</p>
                    <p className="text-sm text-gray-500">
                      {s.owner.firstName} {s.owner.lastName} · {s.owner.email} · {s.owner.phone}
                    </p>
                  </div>
                  <button
                    onClick={() => handleVerifyStore(s.id)}
                    disabled={busyId === s.id}
                    className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60"
                  >
                    <ShieldCheck size={15} />
                    Vérifier
                  </button>
                  <button
                    onClick={() => {
                      setRejectingStoreId(rejectingStoreId === s.id ? null : s.id);
                      setRejectReason('');
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <X size={15} />
                    Rejeter
                  </button>
                </div>

                {rejectingStoreId === s.id && (
                  <div className="mt-3 flex gap-2 border-t border-gray-100 pt-3">
                    <input
                      autoFocus
                      placeholder="Raison du rejet (visible par le vendeur)"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    />
                    <button
                      onClick={() => handleRejectStore(s.id)}
                      disabled={busyId === s.id || !rejectReason.trim()}
                      className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-60"
                    >
                      Confirmer le rejet
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
