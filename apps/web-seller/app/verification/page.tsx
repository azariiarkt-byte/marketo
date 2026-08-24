'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, XCircle, Upload, ImageOff } from 'lucide-react';
import { Sidebar } from '../../components/Sidebar';
import { useAuth } from '../../lib/auth/auth-context';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import { uploadVerificationDocument } from '../../lib/graphql/auth-rest-client';
import {
  MY_VERIFICATION_DOCUMENTS_QUERY,
  MyVerificationDocumentsData,
  VerificationDocument,
  DOCUMENT_TYPE_LABELS,
} from '../../lib/graphql/queries/verification';

const DOCUMENT_TYPES = ['CIN_RECTO', 'CIN_VERSO', 'SELFIE', 'PROOF_OF_ADDRESS'] as const;

function StatusBadge({ status }: { status?: string }) {
  if (status === 'VERIFIED') {
    return (
      <span className="flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-600">
        <CheckCircle2 size={12} />
        Validé
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600">
        <XCircle size={12} />
        Rejeté
      </span>
    );
  }
  if (status === 'PENDING') {
    return (
      <span className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-600">
        <Clock size={12} />
        En attente
      </span>
    );
  }
  return <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-500">Manquant</span>;
}

export default function VerificationPage() {
  const { user, accessToken, refreshAccessToken, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [documents, setDocuments] = useState<VerificationDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  async function load() {
    setLoading(true);
    try {
      const data = await request<MyVerificationDocumentsData>(MY_VERIFICATION_DOCUMENTS_QUERY);
      setDocuments(data.myVerificationDocuments);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger tes documents');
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
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  async function handleUpload(type: string, file: File) {
    setUploadingType(type);
    setError(null);
    try {
      await uploadVerificationDocument(type, file, accessToken, refreshAccessToken);
      await load();
    } catch (err: any) {
      setError(err.message ?? "Échec de l'upload");
    } finally {
      setUploadingType(null);
    }
  }

  if (authLoading || !user) return null;

  if (user.role !== 'SELLER') {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-700">Réservé aux vendeurs.</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Vérification du compte</h1>
        <p className="mb-6 text-sm text-gray-500">
          Envoie ces documents pour faire vérifier ta boutique (badge "vendeur vérifié" visible par les acheteurs).
        </p>

        {error && (
          <div className="mb-4 max-w-xl rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="max-w-xl space-y-3">
          {DOCUMENT_TYPES.map((type) => {
            const doc = documents.find((d) => d.type === type);
            return (
              <div key={type} className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gray-100">
                    {doc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={doc.fileUrl} alt="" className="h-full w-full rounded-lg object-cover" />
                    ) : (
                      <ImageOff size={16} className="text-gray-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900">{DOCUMENT_TYPE_LABELS[type]}</p>
                    {doc?.status === 'REJECTED' && doc.rejectReason && (
                      <p className="text-xs text-red-600">{doc.rejectReason}</p>
                    )}
                  </div>
                  <StatusBadge status={doc?.status} />
                </div>

                <input
                  ref={(el) => {
                    fileInputRefs.current[type] = el;
                  }}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload(type, file);
                    e.target.value = '';
                  }}
                />
                <button
                  onClick={() => fileInputRefs.current[type]?.click()}
                  disabled={uploadingType === type}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                >
                  <Upload size={14} />
                  {uploadingType === type ? 'Envoi…' : doc ? 'Remplacer le fichier' : 'Envoyer'}
                </button>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
