'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { Sidebar } from '../../components/Sidebar';
import { useAuth } from '../../lib/auth/auth-context';
import { PERMISSION_LABELS } from '../../lib/auth/permissions';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import {
  ADMIN_CATEGORIES_QUERY,
  AdminCategory,
  CREATE_CATEGORY_MUTATION,
  UPDATE_CATEGORY_MUTATION,
  DELETE_CATEGORY_MUTATION,
} from '../../lib/graphql/queries/categories';

export default function CategoriesPage() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await request<{ adminCategories: AdminCategory[] }>(ADMIN_CATEGORIES_QUERY);
      setCategories(data.adminCategories);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger les catégories');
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

  function openCreateForm() {
    setEditingId(null);
    setName('');
    setParentId('');
    setShowForm(true);
  }

  function openEditForm(cat: AdminCategory) {
    setEditingId(cat.id);
    setName(cat.name);
    setParentId(cat.parentId ?? '');
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        await request(UPDATE_CATEGORY_MUTATION, {
          id: editingId,
          input: { name, parentId: parentId || undefined },
        });
      } else {
        await request(CREATE_CATEGORY_MUTATION, { input: { name, parentId: parentId || undefined } });
      }
      setShowForm(false);
      await load();
    } catch (err: any) {
      setError(err.message ?? "Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Supprimer cette catégorie ?')) return;
    setBusyId(id);
    try {
      await request(DELETE_CATEGORY_MUTATION, { id });
      await load();
    } catch (err: any) {
      setError(err.message ?? 'Échec de la suppression');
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

  if (!user.adminPermissions.includes('MANAGE_CATEGORIES')) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-700">
          Cette section nécessite la permission "{PERMISSION_LABELS['MANAGE_CATEGORIES']}".
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Catégories</h1>
            <p className="text-sm text-gray-500">
              {loading ? 'Chargement…' : `${categories.length} catégorie${categories.length > 1 ? 's' : ''}`}
            </p>
          </div>
          <button
            onClick={openCreateForm}
            className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus size={16} />
            Nouvelle catégorie
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {showForm && (
          <form onSubmit={handleSubmit} className="mb-6 max-w-md space-y-3 rounded-xl border border-gray-200 bg-white p-4">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-gray-700">Nom</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-gray-700">Catégorie parente (facultatif)</span>
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              >
                <option value="">Aucune (catégorie racine)</option>
                {categories
                  .filter((c) => c.id !== editingId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? 'Enregistrement…' : editingId ? 'Modifier' : 'Créer'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Annuler
              </button>
            </div>
          </form>
        )}

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Nom</th>
                <th className="px-4 py-3 font-medium">Catégorie parente</th>
                <th className="px-4 py-3 font-medium">Annonces</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {categories.map((cat) => (
                <tr key={cat.id}>
                  <td className="px-4 py-3 font-medium text-gray-900">{cat.name}</td>
                  <td className="px-4 py-3 text-gray-500">
                    {categories.find((c) => c.id === cat.parentId)?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{cat.productCount}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => openEditForm(cat)} className="text-gray-400 hover:text-gray-700">
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => handleDelete(cat.id)}
                        disabled={busyId === cat.id || cat.productCount > 0}
                        title={cat.productCount > 0 ? 'Encore utilisée par des annonces' : undefined}
                        className="text-gray-400 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
