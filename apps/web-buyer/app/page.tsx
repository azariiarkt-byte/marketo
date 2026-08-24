'use client';

import { useEffect, useState } from 'react';
import { PackageSearch } from 'lucide-react';
import { Header } from '../components/Header';
import { CategorySidebar } from '../components/CategorySidebar';
import { ProductCard } from '../components/ProductCard';
import { useGraphQLRequest } from '../lib/graphql/use-graphql-request';
import { HOMEPAGE_QUERY, HomepageData } from '../lib/graphql/queries/homepage';

export default function Home() {
  const request = useGraphQLRequest();

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [data, setData] = useState<HomepageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Petit debounce pour ne pas relancer une requête à chaque frappe
    const timeout = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await request<HomepageData>(HOMEPAGE_QUERY, {
          filter: {
            search: search || undefined,
            categoryId: categoryId || undefined,
          },
          pagination: { take: 24, skip: 0 },
        });
        setData(result);
      } catch (err: any) {
        setError(err.message ?? 'Impossible de charger les annonces');
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timeout);
  }, [search, categoryId, request]);

  return (
    <div className="min-h-screen">
      <Header searchValue={search} onSearchChange={setSearch} />

      <main className="mx-auto flex max-w-7xl gap-8 px-6 py-8">
        <CategorySidebar
          categories={data?.categories ?? []}
          selectedCategoryId={categoryId}
          onSelect={setCategoryId}
        />

        <div className="flex-1">
          <h1 className="mb-1 text-2xl font-bold text-gray-900">
            {search ? `Résultats pour « ${search} »` : 'Produits populaires'}
          </h1>
          <p className="mb-6 text-sm text-gray-500">
            Des milliers de produits de qualité, vendus par des vendeurs vérifiés partout à Madagascar.
          </p>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
          )}

          {loading && !data && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-square animate-pulse rounded-xl bg-gray-100" />
              ))}
            </div>
          )}

          {data && data.products.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gray-300 py-16 text-center">
              <PackageSearch className="text-gray-300" size={40} />
              <p className="text-gray-500">
                Aucun produit ne correspond à ta recherche pour l'instant.
              </p>
            </div>
          )}

          {data && data.products.length > 0 && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {data.products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
