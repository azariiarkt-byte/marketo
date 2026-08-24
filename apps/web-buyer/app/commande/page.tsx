'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Smartphone, Truck } from 'lucide-react';
import { Header } from '../../components/Header';
import { useAuth } from '../../lib/auth/auth-context';
import { useCart } from '../../lib/cart/cart-context';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import {
  CHECKOUT_MUTATION,
  CheckoutData,
  CreatedOrder,
  INITIATE_PAYMENT_MUTATION,
  InitiatePaymentResult,
  PaymentProvider,
} from '../../lib/graphql/queries/checkout';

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

interface PaymentState {
  provider: PaymentProvider;
  payerPhone: string;
  submitting: boolean;
  result: InitiatePaymentResult['initiatePayment'] | null;
  error: string | null;
}

export default function CheckoutPage() {
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const request = useGraphQLRequest();
  const router = useRouter();

  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const [orders, setOrders] = useState<CreatedOrder[] | null>(null);
  const [payments, setPayments] = useState<Record<string, PaymentState>>({});

  useEffect(() => {
    if (!user) router.push('/login');
  }, [user, router]);

  if (!user) return null;

  async function handleCreateOrders(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingOrder(true);
    setOrderError(null);
    try {
      const data = await request<CheckoutData>(CHECKOUT_MUTATION, {
        input: { deliveryAddress, deliveryCity, deliveryNotes: deliveryNotes || undefined },
      });
      setOrders(data.checkout);
      setPayments(
        Object.fromEntries(
          data.checkout.map((o) => [
            o.id,
            { provider: 'MVOLA' as PaymentProvider, payerPhone: '', submitting: false, result: null, error: null },
          ]),
        ),
      );
      await refreshCart(); // le panier est vidé côté serveur une fois converti en commandes
    } catch (err: any) {
      setOrderError(err.message ?? 'Échec de la création de la commande');
    } finally {
      setSubmittingOrder(false);
    }
  }

  function updatePayment(orderId: string, patch: Partial<PaymentState>) {
    setPayments((prev) => ({ ...prev, [orderId]: { ...prev[orderId], ...patch } }));
  }

  async function handlePay(order: CreatedOrder) {
    const state = payments[order.id];
    updatePayment(order.id, { submitting: true, error: null });
    try {
      const data = await request<InitiatePaymentResult>(INITIATE_PAYMENT_MUTATION, {
        input: {
          orderId: order.id,
          sellerId: order.seller.id,
          amount: order.total,
          provider: state.provider,
          payerPhone: MOBILE_MONEY_PROVIDERS.includes(state.provider) ? state.payerPhone : undefined,
        },
      });
      updatePayment(order.id, { result: data.initiatePayment, submitting: false });
    } catch (err: any) {
      updatePayment(order.id, { error: err.message ?? 'Échec du paiement', submitting: false });
    }
  }

  return (
    <div className="min-h-screen">
      <Header searchValue="" onSearchChange={() => router.push('/')} />

      <main className="mx-auto max-w-2xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">Commande</h1>

        {!orders && (
          <form onSubmit={handleCreateOrders} className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900">
              <Truck size={18} />
              Adresse de livraison
            </h2>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-gray-700">Adresse</span>
              <input
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-gray-700">Ville</span>
              <input
                required
                value={deliveryCity}
                onChange={(e) => setDeliveryCity(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-gray-700">Notes (facultatif)</span>
              <textarea
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                rows={2}
                className="rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </label>

            {orderError && <p className="text-sm text-red-600">{orderError}</p>}

            <button
              type="submit"
              disabled={submittingOrder}
              className="w-full rounded-lg bg-brand-600 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submittingOrder ? 'Création…' : 'Confirmer la commande'}
            </button>
          </form>
        )}

        {orders && (
          <div className="space-y-6">
            <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              <CheckCircle2 size={18} />
              {orders.length > 1
                ? `${orders.length} commandes créées (une par vendeur). Choisis un moyen de paiement pour chacune.`
                : 'Commande créée. Choisis un moyen de paiement.'}
            </div>

            {orders.map((order) => {
              const state = payments[order.id];
              return (
                <div key={order.id} className="rounded-xl border border-gray-200 bg-white p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900">{order.orderNumber}</p>
                      <p className="text-sm text-gray-500">
                        Vendu par {order.seller.firstName} {order.seller.lastName}
                      </p>
                    </div>
                    <p className="text-lg font-bold text-gray-900">{formatPrice(order.total, order.currency)}</p>
                  </div>

                  {!state.result ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {(Object.keys(PROVIDER_LABELS) as PaymentProvider[]).map((provider) => (
                          <button
                            key={provider}
                            onClick={() => updatePayment(order.id, { provider })}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                              state.provider === provider
                                ? 'border-brand-600 bg-brand-50 text-brand-700'
                                : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                            }`}
                          >
                            {PROVIDER_LABELS[provider]}
                          </button>
                        ))}
                      </div>

                      {MOBILE_MONEY_PROVIDERS.includes(state.provider) && (
                        <input
                          placeholder="Numéro de téléphone (ex: 034 35 000 03)"
                          value={state.payerPhone}
                          onChange={(e) => updatePayment(order.id, { payerPhone: e.target.value })}
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                        />
                      )}

                      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

                      <button
                        onClick={() => handlePay(order)}
                        disabled={
                          state.submitting ||
                          (MOBILE_MONEY_PROVIDERS.includes(state.provider) && !state.payerPhone)
                        }
                        className="w-full rounded-lg bg-brand-600 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                      >
                        {state.submitting ? 'Paiement en cours…' : 'Payer'}
                      </button>
                    </div>
                  ) : (
                    <PaymentResult result={state.result} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

function PaymentResult({ result }: { result: InitiatePaymentResult['initiatePayment'] }) {
  if (result.checkoutUrl) {
    // Orange Money : redirection obligatoire vers leur page pour saisir l'OTP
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
