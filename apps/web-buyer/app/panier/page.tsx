'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ImageOff, Trash2, ShoppingBag } from 'lucide-react';
import { Header } from '../../components/Header';
import { useAuth } from '../../lib/auth/auth-context';
import { useCart } from '../../lib/cart/cart-context';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import { MY_CART_QUERY, MyCartData, REMOVE_FROM_CART_MUTATION } from '../../lib/graphql/queries/cart';

function formatPrice(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}

export default function CartPage() {
  const { user, loading: authLoading } = useAuth();
  const { refreshCart } = useCart();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [data, setData] = useState<MyCartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function loadCart() {
    setLoading(true);
    try {
      const result = await request<MyCartData>(MY_CART_QUERY);
      setData(result);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger le panier');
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
    loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  async function handleRemove(cartItemId: string) {
    setRemovingId(cartItemId);
    try {
      await request(REMOVE_FROM_CART_MUTATION, { cartItemId });
      await loadCart();
      await refreshCart();
    } catch (err: any) {
      setError(err.message ?? "Échec de la suppression");
    } finally {
      setRemovingId(null);
    }
  }

  if (authLoading || (user && loading && !data)) {
    return (
      <div className="min-h-screen">
        <Header searchValue="" onSearchChange={() => router.push('/')} />
        <p className="p-8 text-gray-500">Chargement…</p>
      </div>
    );
  }

  if (!user) return null;

  const items = data?.myCart?.items ?? [];
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const currency = items[0]?.product.currency ?? 'MGA';

  // Regroupement par vendeur — c'est exactement ce que checkout() fera côté
  // serveur (une commande par vendeur), donc autant le montrer ici.
  const bySeller = items.reduce<Record<string, typeof items>>((acc, item) => {
    acc[item.seller.id] = acc[item.seller.id] ?? [];
    acc[item.seller.id].push(item);
    return acc;
  }, {});

  return (
    <div className="min-h-screen">
      <Header searchValue="" onSearchChange={() => router.push('/')} />

      <main className="mx-auto max-w-4xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">Mon panier</h1>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gray-300 py-16 text-center">
            <ShoppingBag className="text-gray-300" size={40} />
            <p className="text-gray-500">Ton panier est vide.</p>
            <Link href="/" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              Parcourir les annonces
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-6">
              {Object.entries(bySeller).map(([sellerId, sellerItems]) => (
                <section key={sellerId} className="rounded-xl border border-gray-200 bg-white p-4">
                  <p className="mb-3 text-sm font-medium text-gray-500">
                    Vendu par {sellerItems[0].seller.firstName} {sellerItems[0].seller.lastName}
                  </p>
                  <ul className="space-y-3">
                    {sellerItems.map((item) => (
                      <li key={item.id} className="flex items-center gap-3">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gray-100">
                          {item.product.images[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.product.images[0].url}
                              alt=""
                              className="h-full w-full rounded-lg object-cover"
                            />
                          ) : (
                            <ImageOff size={18} className="text-gray-300" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-gray-900">{item.product.title}</p>
                          <p className="text-xs text-gray-500">
                            {item.quantity} × {formatPrice(item.unitPrice, item.product.currency)}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold text-gray-900">
                          {formatPrice(item.unitPrice * item.quantity, item.product.currency)}
                        </p>
                        <button
                          onClick={() => handleRemove(item.id)}
                          disabled={removingId === item.id}
                          className="shrink-0 p-2 text-gray-400 hover:text-red-600"
                          aria-label="Retirer du panier"
                        >
                          <Trash2 size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between rounded-xl border border-gray-200 bg-white p-5">
              <div>
                <p className="text-sm text-gray-500">Total ({items.length} article{items.length > 1 ? 's' : ''})</p>
                <p className="text-xl font-bold text-gray-900">{formatPrice(total, currency)}</p>
              </div>
              <Link
                href="/commande"
                className="rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
              >
                Passer commande
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
