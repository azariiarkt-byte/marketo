'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '../../../components/Sidebar';
import { useAuth } from '../../../lib/auth/auth-context';
import { useGraphQLRequest } from '../../../lib/graphql/use-graphql-request';
import {
  CATEGORIES_QUERY,
  Category,
  CREATE_PRODUCT_MUTATION,
} from '../../../lib/graphql/queries/products';

export default function NewProductPage() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('1');
  const [categoryId, setCategoryId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    (async () => {
      try {
        const data = await request<{ categories: Category[] }>(CATEGORIES_QUERY);
        setCategories(data.categories);
        if (data.categories[0]) setCategoryId(data.categories[0].id);
      } catch {
        // silencieux : le select restera vide, l'utilisateur verra l'erreur au submit
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const data = await request<{ createProduct: { id: string } }>(CREATE_PRODUCT_MUTATION, {
        input: {
          title,
          description,
          price: Number(price),
          stock: Number(stock),
          categoryId,
        },
      });
      // Redirection vers l'écran d'édition : c'est là qu'on ajoute les photos
      // (une annonce doit exister en base avant qu'on puisse lui rattacher des images).
      router.push(`/annonces/${data.createProduct.id}`);
    } catch (err: any) {
      setError(err.message ?? "Échec de la création de l'annonce");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || !user) return null;

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">Nouvelle annonce</h1>

        <form onSubmit={handleSubmit} className="max-w-xl space-y-4 rounded-xl border border-gray-200 bg-white p-6">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-gray-700">Titre</span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-gray-700">Description</span>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-gray-700">Prix (MGA)</span>
              <input
                required
                type="number"
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-gray-700">Stock</span>
              <input
                required
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-gray-700">Catégorie</span>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={submitting || !categoryId}
            className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {submitting ? 'Création…' : 'Créer l\u2019annonce'}
          </button>
          <p className="text-xs text-gray-500">
            Tu pourras ajouter des photos juste après — l'annonce passe en modération avant d'être visible publiquement.
          </p>
        </form>
      </main>
    </div>
  );
}
