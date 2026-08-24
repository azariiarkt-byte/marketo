'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, ImageOff, Archive } from 'lucide-react';
import { Sidebar } from '../../components/Sidebar';
import { useAuth } from '../../lib/auth/auth-context';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import {
  MY_PRODUCTS_QUERY,
  MyProductsData,
  ARCHIVE_PRODUCT_MUTATION,
} from '../../lib/graphql/queries/products';

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Brouillon',
  PENDING: 'En attente',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspendue',
  SOLD_OUT: 'Épuisée',
  ARCHIVED: 'Archivée',
};

const STATUS_STYLES: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  PENDING: 'bg-blue-50 text-blue-600',
  ACTIVE: 'bg-green-50 text-green-600',
  SUSPENDED: 'bg-red-50 text-red-600',
  SOLD_OUT: 'bg-orange-50 text-orange-600',
  ARCHIVED: 'bg-gray-100 text-gray-400',
};

function formatPrice(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}

export default function MyProductsPage() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [data, setData] = useState<MyProductsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  async function loadProducts() {
    setLoading(true);
    try {
      const result = await request<MyProductsData>(MY_PRODUCTS_QUERY);
      setData(result);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger tes annonces');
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
    loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  async function handleArchive(id: string) {
    if (!confirm('Archiver cette annonce ? Elle disparaîtra du catalogue.')) return;
    setArchivingId(id);
    try {
      await request(ARCHIVE_PRODUCT_MUTATION, { id });
      await loadProducts();
    } catch (err: any) {
      setError(err.message ?? "Échec de l'archivage");
    } finally {
      setArchivingId(null);
    }
  }

  if (authLoading || (user && loading && !data)) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-500">Chargement…</main>
      </div>
    );
  }

  if (!user) return null;

  const products = data?.myProducts ?? [];

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Mes annonces</h1>
            <p className="text-sm text-gray-500">{products.length} annonce{products.length > 1 ? 's' : ''}</p>
          </div>
          <Link
            href="/annonces/nouvelle"
            className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus size={16} />
            Nouvelle annonce
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {products.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gray-300 py-16 text-center">
            <p className="text-gray-500">Tu n'as pas encore publié d'annonce.</p>
            <Link href="/annonces/nouvelle" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              Créer ma première annonce
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Annonce</th>
                  <th className="px-4 py-3 font-medium">Prix</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="flex items-center gap-3 px-4 py-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100">
                        {p.images[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.images[0].url} alt="" className="h-full w-full rounded-lg object-cover" />
                        ) : (
                          <ImageOff size={16} className="text-gray-300" />
                        )}
                      </div>
                      <Link href={`/annonces/${p.id}`} className="font-medium text-gray-900 hover:text-brand-600">
                        {p.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{formatPrice(p.price, p.currency)}</td>
                    <td className="px-4 py-3 text-gray-700">{p.stock}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[p.status]}`}>
                        {STATUS_LABELS[p.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.status !== 'ARCHIVED' && (
                        <button
                          onClick={() => handleArchive(p.id)}
                          disabled={archivingId === p.id}
                          className="inline-flex items-center gap-1 text-gray-400 hover:text-red-600"
                          title="Archiver"
                        >
                          <Archive size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
