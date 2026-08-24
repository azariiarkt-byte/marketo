'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Users, Store, Package, Flag, ShieldCheck } from 'lucide-react';
import { Sidebar } from '../components/Sidebar';
import { StatCard } from '../components/StatCard';
import { useAuth } from '../lib/auth/auth-context';
import { useGraphQLRequest } from '../lib/graphql/use-graphql-request';
import { ADMIN_DASHBOARD_QUERY, AdminDashboardData } from '../lib/graphql/queries/admin-dashboard';

export default function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    if (user.role !== 'ADMIN') return;

    (async () => {
      setLoading(true);
      try {
        // Une seule requête, deux services différents (auth-service pour les
        // utilisateurs, catalogue-service pour les produits) — la gateway
        // les compose en une seule réponse via la fédération.
        const result = await request<AdminDashboardData>(ADMIN_DASHBOARD_QUERY);
        setData(result);
        setError(null);
      } catch (err: any) {
        setError(err.message ?? 'Impossible de charger le tableau de bord');
      } finally {
        setLoading(false);
      }
    })();
  }, [authLoading, user, request, router]);

  if (authLoading || (user?.role === 'ADMIN' && loading && !data)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Chargement…</p>
      </div>
    );
  }

  if (!user) return null;

  if (user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-screen items-center justify-center px-6 text-center">
        <div>
          <p className="text-lg font-medium text-gray-900">Ce compte n'a pas accès au back-office</p>
          <p className="mt-1 text-sm text-gray-500">Connecte-toi avec un compte administrateur pour continuer.</p>
        </div>
      </div>
    );
  }

  const userStats = data?.adminUserStats;
  const productStats = data?.adminProductStats;

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 px-8 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Tableau de bord</h1>
        <p className="mb-6 text-sm text-gray-500">Aperçu général de la plateforme.</p>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={Users} label="Utilisateurs" value={String(userStats?.totalUsers ?? 0)} accent="blue" />
          <StatCard icon={Store} label="Vendeurs vérifiés" value={String(userStats?.verifiedStores ?? 0)} accent="green" />
          <StatCard icon={Package} label="Annonces actives" value={String(productStats?.activeProducts ?? 0)} accent="orange" />
          <StatCard icon={Flag} label="Signalements ouverts" value={String(productStats?.reportedProducts ?? 0)} accent="purple" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="mb-4 font-semibold text-gray-900">Utilisateurs</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-500">Acheteurs</dt>
                <dd className="font-medium text-gray-900">{userStats?.totalBuyers ?? 0}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Vendeurs</dt>
                <dd className="font-medium text-gray-900">{userStats?.totalSellers ?? 0}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-gray-500">
                  <ShieldCheck size={14} />
                  Vérifications en attente
                </dt>
                <dd className="font-medium text-gray-900">{userStats?.pendingStoreVerifications ?? 0}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="mb-4 font-semibold text-gray-900">Catalogue</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-500">Total annonces</dt>
                <dd className="font-medium text-gray-900">{productStats?.totalProducts ?? 0}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">En attente de modération</dt>
                <dd className="font-medium text-gray-900">{productStats?.pendingProducts ?? 0}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Catégories</dt>
                <dd className="font-medium text-gray-900">{productStats?.totalCategories ?? 0}</dd>
              </div>
            </dl>
          </section>
        </div>
      </main>
    </div>
  );
}
