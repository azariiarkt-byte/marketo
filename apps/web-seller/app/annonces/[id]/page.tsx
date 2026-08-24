'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ImageOff, Trash2, Upload } from 'lucide-react';
import { Sidebar } from '../../../components/Sidebar';
import { useAuth } from '../../../lib/auth/auth-context';
import { useGraphQLRequest } from '../../../lib/graphql/use-graphql-request';
import { uploadProductImage, deleteProductImage } from '../../../lib/graphql/catalogue-rest-client';
import {
  PRODUCT_FORM_QUERY,
  ProductFormData,
  UPDATE_PRODUCT_MUTATION,
} from '../../../lib/graphql/queries/products';

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const { user, accessToken, refreshAccessToken, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [data, setData] = useState<ProductFormData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [stock, setStock] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  async function loadProduct() {
    setLoading(true);
    try {
      const result = await request<ProductFormData>(PRODUCT_FORM_QUERY, { id });
      setData(result);
      if (result.product) {
        setTitle(result.product.title);
        setDescription(result.product.description);
        setPrice(String(result.product.price));
        setCompareAtPrice(result.product.compareAtPrice ? String(result.product.compareAtPrice) : '');
        setStock(String(result.product.stock));
        setCategoryId(result.product.category.id);
      }
      setError(null);
    } catch (err: any) {
      setError(err.message ?? "Impossible de charger l'annonce");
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
    loadProduct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      const result = await request<{ updateProduct: { id: string; status: string } }>(UPDATE_PRODUCT_MUTATION, {
        id,
        input: {
          title,
          description,
          price: Number(price),
          compareAtPrice: compareAtPrice ? Number(compareAtPrice) : undefined,
          stock: Number(stock),
          categoryId,
        },
      });
      setSaveMessage(
        result.updateProduct.status === 'PENDING'
          ? 'Modifications enregistrées — repassée en modération avant republication.'
          : 'Modifications enregistrées.',
      );
    } catch (err: any) {
      setSaveMessage(err.message ?? "Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setImageError(null);
    try {
      await uploadProductImage(id, file, accessToken, refreshAccessToken);
      await loadProduct();
    } catch (err: any) {
      setImageError(err.message ?? "Échec de l'upload de l'image");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDeleteImage(imageId: string) {
    setImageError(null);
    try {
      await deleteProductImage(id, imageId, accessToken, refreshAccessToken);
      await loadProduct();
    } catch (err: any) {
      setImageError(err.message ?? "Échec de la suppression de l'image");
    }
  }

  if (authLoading || !user) return null;

  if (loading && !data) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-500">Chargement…</main>
      </div>
    );
  }

  if (error && !data?.product) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-red-600">{error}</main>
      </div>
    );
  }

  if (data?.product && data.product.seller.id !== user.id) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-700">Cette annonce ne t'appartient pas.</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">Modifier l'annonce</h1>

        <div className="grid max-w-3xl grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Photos */}
          <section className="rounded-xl border border-gray-200 bg-white p-5 lg:order-2">
            <h2 className="mb-3 font-semibold text-gray-900">Photos</h2>

            <div className="mb-3 grid grid-cols-3 gap-2">
              {data?.product?.images.map((img) => (
                <div key={img.id} className="group relative aspect-square overflow-hidden rounded-lg bg-gray-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" className="h-full w-full object-cover" />
                  <button
                    onClick={() => handleDeleteImage(img.id)}
                    className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-gray-600 opacity-0 group-hover:opacity-100 hover:text-red-600"
                    aria-label="Supprimer cette photo"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {(!data?.product?.images || data.product.images.length === 0) && (
                <div className="col-span-3 flex flex-col items-center gap-2 rounded-lg border border-dashed border-gray-300 py-8 text-gray-400">
                  <ImageOff size={24} />
                  <p className="text-xs">Aucune photo pour l'instant</p>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelected}
              className="hidden"
              id="product-image-input"
            />
            <label
              htmlFor="product-image-input"
              className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-gray-300 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              <Upload size={15} />
              {uploading ? 'Envoi…' : 'Ajouter une photo'}
            </label>
            {imageError && <p className="mt-2 text-sm text-red-600">{imageError}</p>}
          </section>

          {/* Infos */}
          <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 lg:order-1">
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
                <span className="font-medium text-gray-700">Prix barré (facultatif)</span>
                <input
                  type="number"
                  min={0}
                  value={compareAtPrice}
                  onChange={(e) => setCompareAtPrice(e.target.value)}
                  className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                />
              </label>
            </div>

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

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-gray-700">Catégorie</span>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              >
                {data?.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            {saveMessage && <p className="text-sm text-gray-600">{saveMessage}</p>}

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
