'use client';

import { useEffect, useState, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { Sidebar } from '../../components/Sidebar';
import { useAuth } from '../../lib/auth/auth-context';
import { PERMISSION_LABELS, ALL_PERMISSIONS } from '../../lib/auth/permissions';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import {
  ADMIN_USERS_QUERY,
  AdminUser,
  UPDATE_USER_ROLE_MUTATION,
  UPDATE_USER_STATUS_MUTATION,
  UPDATE_ADMIN_PERMISSIONS_MUTATION,
  ROLE_LABELS,
  STATUS_LABELS,
} from '../../lib/graphql/queries/users';

const ROLE_OPTIONS = ['BUYER', 'SELLER', 'ADMIN'];
const STATUS_OPTIONS = ['ACTIVE', 'SUSPENDED', 'BANNED'];

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: 'bg-green-50 text-green-600',
  SUSPENDED: 'bg-orange-50 text-orange-600',
  BANNED: 'bg-red-50 text-red-600',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function UsersPage() {
  const { user: me, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function load(searchValue?: string) {
    setLoading(true);
    try {
      const data = await request<{ adminUsers: AdminUser[] }>(ADMIN_USERS_QUERY, { search: searchValue || undefined });
      setUsers(data.adminUsers);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger les utilisateurs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authLoading) return;
    if (!me) {
      router.push('/login');
      return;
    }
    if (me.role !== 'ADMIN') return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, me]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (me?.role === 'ADMIN') load(search);
    }, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function handleRoleChange(userId: string, role: string) {
    setBusyId(userId);
    try {
      await request(UPDATE_USER_ROLE_MUTATION, { userId, input: { role } });
      await load(search);
    } catch (err: any) {
      setError(err.message ?? 'Échec du changement de rôle');
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatusChange(userId: string, status: string) {
    setBusyId(userId);
    try {
      await request(UPDATE_USER_STATUS_MUTATION, { userId, input: { status } });
      await load(search);
    } catch (err: any) {
      setError(err.message ?? 'Échec du changement de statut');
    } finally {
      setBusyId(null);
    }
  }

  async function handleTogglePermission(u: AdminUser, permission: string) {
    const next = u.adminPermissions.includes(permission)
      ? u.adminPermissions.filter((p) => p !== permission)
      : [...u.adminPermissions, permission];

    setBusyId(u.id);
    try {
      await request(UPDATE_ADMIN_PERMISSIONS_MUTATION, { userId: u.id, permissions: next });
      await load(search);
    } catch (err: any) {
      setError(err.message ?? 'Échec de la mise à jour des permissions');
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || !me) return null;

  if (me.role !== 'ADMIN') {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-700">Accès réservé aux administrateurs.</main>
      </div>
    );
  }

  if (!me.adminPermissions.includes('MANAGE_USERS')) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8 text-gray-700">
          Cette section nécessite la permission "{PERMISSION_LABELS['MANAGE_USERS']}".
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <h1 className="mb-1 text-2xl font-bold text-gray-900">Utilisateurs</h1>
        <p className="mb-4 text-sm text-gray-500">
          {loading ? 'Chargement…' : `${users.length} utilisateur${users.length > 1 ? 's' : ''}`}
        </p>

        <div className="relative mb-4 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom ou email…"
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
          />
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Utilisateur</th>
                <th className="px-4 py-3 font-medium">Inscrit le</th>
                <th className="px-4 py-3 font-medium">Rôle</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((u) => {
                const isSelf = u.id === me.id;
                return (
                  <Fragment key={u.id}>
                    <tr>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">
                          {u.firstName} {u.lastName}
                        </p>
                        <p className="text-xs text-gray-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{formatDate(u.createdAt)}</td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          disabled={isSelf || busyId === u.id}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="rounded-lg border border-gray-300 px-2 py-1 text-xs disabled:opacity-50"
                          title={isSelf ? 'Tu ne peux pas changer ton propre rôle' : undefined}
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.status}
                          disabled={isSelf || busyId === u.id}
                          onChange={(e) => handleStatusChange(u.id, e.target.value)}
                          title={isSelf ? 'Tu ne peux pas changer le statut de ton propre compte' : undefined}
                          className={`rounded-full border-0 px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${STATUS_STYLES[u.status]}`}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {u.role === 'ADMIN' && (
                          <button
                            onClick={() => setExpandedId(expandedId === u.id ? null : u.id)}
                            className="text-xs font-medium text-brand-600 hover:text-brand-700"
                          >
                            Permissions
                          </button>
                        )}
                      </td>
                    </tr>
                    {expandedId === u.id && u.role === 'ADMIN' && (
                      <tr className="bg-gray-50">
                        <td colSpan={5} className="px-4 py-3">
                          <div className="flex flex-wrap gap-3">
                            {ALL_PERMISSIONS.map((perm) => (
                              <label key={perm} className="flex items-center gap-1.5 text-xs text-gray-700">
                                <input
                                  type="checkbox"
                                  checked={u.adminPermissions.includes(perm)}
                                  disabled={busyId === u.id}
                                  onChange={() => handleTogglePermission(u, perm)}
                                  className="rounded border-gray-300"
                                />
                                {PERMISSION_LABELS[perm]}
                              </label>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
