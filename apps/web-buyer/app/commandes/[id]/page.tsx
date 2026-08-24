'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ImageOff, CheckCircle2, Smartphone, Truck } from 'lucide-react';
import { Header } from '../../../components/Header';
import { useAuth } from '../../../lib/auth/auth-context';
import { useGraphQLRequest } from '../../../lib/graphql/use-graphql-request';
import {
  ORDER_DETAIL_QUERY,
  OrderDetailData,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from '../../../lib/graphql/queries/orders';
import {
  INITIATE_PAYMENT_MUTATION,
  InitiatePaymentResult,
  PaymentProvider,
} from '../../../lib/graphql/queries/checkout';

const PROVIDER_LABELS: Record<PaymentProvider, string> = {
  ORANGE_MONEY: 'Orange Money',
  MVOLA: 'Mvola',
  AIRTEL_MONEY: 'Airtel Money',
  CASH_ON_DELIVERY: 'Paiement à la livraison',
};
const MOBILE_MONEY_PROVIDERS: PaymentProvider[] = ['ORANGE_MONEY', 'MVOLA', 'AIRTEL_MONEY'];

function formatPrice(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [data, setData] = useState<OrderDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [provider, setProvider] = useState<PaymentProvider>('MVOLA');
  const [payerPhone, setPayerPhone] = useState('');
  const [payingNow, setPayingNow] = useState(false);
  const [payResult, setPayResult] = useState<InitiatePaymentResult['initiatePayment'] | null>(null);
  const [payError, setPayError] = useState<string | null>(null);

  async function loadOrder() {
    setLoading(true);
    try {
      const result = await request<OrderDetailData>(ORDER_DETAIL_QUERY, { id });
      setData(result);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger la commande');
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
    loadOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, id]);

  async function handlePay() {
    if (!data?.order) return;
    setPayingNow(true);
    setPayError(null);
    try {
      const result = await request<InitiatePaymentResult>(INITIATE_PAYMENT_MUTATION, {
        input: {
          orderId: data.order.id,
          sellerId: data.order.seller.id,
          amount: data.order.total,
          provider,
          payerPhone: MOBILE_MONEY_PROVIDERS.includes(provider) ? payerPhone : undefined,
        },
      });
      setPayResult(result.initiatePayment);
    } catch (err: any) {
      setPayError(err.message ?? 'Échec du paiement');
    } finally {
      setPayingNow(false);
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

  const order = data?.order;

  return (
    <div className="min-h-screen">
      <Header searchValue="" onSearchChange={() => router.push('/')} />

      <main className="mx-auto max-w-2xl px-6 py-8">
        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {!loading && !order && !error && <p className="text-gray-500">Cette commande n'existe pas.</p>}

        {order && (
          <>
            <div className="mb-6 flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{order.orderNumber}</h1>
                <p className="text-sm text-gray-500">
                  Commandée le {formatDate(order.createdAt)} · Vendu par {order.seller.firstName} {order.seller.lastName}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm font-medium ${ORDER_STATUS_STYLES[order.status]}`}>
                {ORDER_STATUS_LABELS[order.status]}
              </span>
            </div>

            <section className="mb-6 rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="mb-3 font-semibold text-gray-900">Articles</h2>
              <ul className="space-y-3">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gray-100">
                      {item.productImageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.productImageUrl} alt="" className="h-full w-full rounded-lg object-cover" />
                      ) : (
                        <ImageOff size={16} className="text-gray-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">{item.productTitle}</p>
                      <p className="text-xs text-gray-500">
                        {item.quantity} × {formatPrice(item.unitPrice, order.currency)}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-gray-900">{formatPrice(item.lineTotal, order.currency)}</p>
                  </li>
                ))}
              </ul>

              <div className="mt-4 space-y-1 border-t border-gray-100 pt-3 text-sm">
                <div className="flex justify-between text-gray-500">
                  <span>Sous-total</span>
                  <span>{formatPrice(order.subtotal, order.currency)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Livraison</span>
                  <span>{formatPrice(order.deliveryFee, order.currency)}</span>
                </div>
                <div className="flex justify-between font-semibold text-gray-900">
                  <span>Total</span>
                  <span>{formatPrice(order.total, order.currency)}</span>
                </div>
              </div>
            </section>

            <section className="mb-6 rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="mb-2 flex items-center gap-2 font-semibold text-gray-900">
                <Truck size={16} />
                Livraison
              </h2>
              <p className="text-sm text-gray-600">
                {order.deliveryAddress}, {order.deliveryCity}
              </p>
            </section>

            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="mb-3 font-semibold text-gray-900">Paiement</h2>

              {payResult ? (
                <PaymentResultView result={payResult} />
              ) : order.payment?.status === 'SUCCEEDED' ? (
                <div className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-700">
                  <CheckCircle2 size={16} />
                  Paiement confirmé.
                </div>
              ) : order.payment && ['PENDING', 'PROCESSING'].includes(order.payment.status) ? (
                order.payment.checkoutUrl ? (
                  <a
                    href={order.payment.checkoutUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 rounded-lg bg-gray-900 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
                  >
                    Continuer le paiement sur Orange Money
                  </a>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                    <Smartphone size={16} />
                    Paiement en cours de confirmation sur ton téléphone.
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  {order.payment?.status === 'FAILED' && (
                    <p className="text-sm text-red-600">Le paiement précédent a échoué — réessaie ci-dessous.</p>
                  )}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(Object.keys(PROVIDER_LABELS) as PaymentProvider[]).map((p) => (
                      <button
                        key={p}
                        onClick={() => setProvider(p)}
                        className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                          provider === p
                            ? 'border-brand-600 bg-brand-50 text-brand-700'
                            : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {PROVIDER_LABELS[p]}
                      </button>
                    ))}
                  </div>

                  {MOBILE_MONEY_PROVIDERS.includes(provider) && (
                    <input
                      placeholder="Numéro de téléphone (ex: 034 35 000 03)"
                      value={payerPhone}
                      onChange={(e) => setPayerPhone(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    />
                  )}

                  {payError && <p className="text-sm text-red-600">{payError}</p>}

                  <button
                    onClick={handlePay}
                    disabled={payingNow || (MOBILE_MONEY_PROVIDERS.includes(provider) && !payerPhone)}
                    className="w-full rounded-lg bg-brand-600 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    {payingNow ? 'Paiement en cours…' : 'Payer'}
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function PaymentResultView({ result }: { result: InitiatePaymentResult['initiatePayment'] }) {
  if (result.checkoutUrl) {
    return (
      <a
        href={result.checkoutUrl}
        target="_blank"
        rel="noreferrer"
        className="flex items-center justify-center gap-2 rounded-lg bg-gray-900 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
      >
        Continuer le paiement sur Orange Money
      </a>
    );
  }
  if (result.provider === 'CASH_ON_DELIVERY') {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
        <Truck size={16} />
        Paiement à la livraison confirmé.
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
      <Smartphone size={16} />
      Vérifie ton téléphone et confirme avec ton code {result.provider === 'MVOLA' ? 'Mvola' : 'Airtel Money'}.
    </div>
  );
}
