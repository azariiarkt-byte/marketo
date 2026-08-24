'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ImageOff, ShieldCheck, Star, Minus, Plus, MessageCircle } from 'lucide-react';
import { Header } from '../../../components/Header';
import { useAuth } from '../../../lib/auth/auth-context';
import { useCart } from '../../../lib/cart/cart-context';
import { useGraphQLRequest } from '../../../lib/graphql/use-graphql-request';
import {
  PRODUCT_DETAIL_QUERY,
  ProductDetailData,
  ADD_TO_CART_MUTATION,
  START_CONVERSATION_MUTATION,
} from '../../../lib/graphql/queries/product-detail';

function formatPrice(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const request = useGraphQLRequest();

  const [data, setData] = useState<ProductDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const [addingToCart, setAddingToCart] = useState(false);
  const [cartMessage, setCartMessage] = useState<string | null>(null);

  const [showContactForm, setShowContactForm] = useState(false);
  const [contactMessage, setContactMessage] = useState('Bonjour, votre annonce est-elle toujours disponible ?');
  const [sendingContact, setSendingContact] = useState(false);
  const [contactResult, setContactResult] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const result = await request<ProductDetailData>(PRODUCT_DETAIL_QUERY, { id });
        setData(result);
      } catch (err: any) {
        setError(err.message ?? "Impossible de charger l'annonce");
      } finally {
        setLoading(false);
      }
    })();
  }, [id, request]);

  async function handleAddToCart() {
    if (!product) return;
    if (!user) {
      router.push('/login');
      return;
    }
    setAddingToCart(true);
    setCartMessage(null);
    try {
      await request(ADD_TO_CART_MUTATION, {
        input: {
          productId: product.id,
          sellerId: product.seller.id,
          unitPrice: product.price,
          quantity,
        },
      });
      await refreshCart();
      setCartMessage('Ajouté au panier !');
    } catch (err: any) {
      setCartMessage(err.message ?? "Échec de l'ajout au panier");
    } finally {
      setAddingToCart(false);
    }
  }

  async function handleSendContact() {
    if (!product) return;
    if (!user) {
      router.push('/login');
      return;
    }
    setSendingContact(true);
    setContactResult(null);
    try {
      await request(START_CONVERSATION_MUTATION, {
        input: {
          recipientId: product.seller.id,
          productId: product.id,
          firstMessage: contactMessage,
        },
      });
      setContactResult('Message envoyé au vendeur !');
      setShowContactForm(false);
    } catch (err: any) {
      setContactResult(err.message ?? "Échec de l'envoi du message");
    } finally {
      setSendingContact(false);
    }
  }

  const product = data?.product;

  return (
    <div className="min-h-screen">
      <Header searchValue="" onSearchChange={() => router.push('/')} />

      <main className="mx-auto max-w-6xl px-6 py-8">
        {loading && <p className="text-gray-500">Chargement…</p>}
        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {!loading && !product && !error && <p className="text-gray-500">Cette annonce n'existe pas ou plus.</p>}

        {product && (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
            {/* Galerie */}
            <div>
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-gray-100">
                {product.images[activeImage] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={product.images[activeImage].url}
                    alt={product.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageOff className="text-gray-300" size={48} />
                )}
              </div>
              {product.images.length > 1 && (
                <div className="mt-3 flex gap-2">
                  {product.images.map((img, i) => (
                    <button
                      key={img.id}
                      onClick={() => setActiveImage(i)}
                      className={`h-16 w-16 overflow-hidden rounded-lg border-2 ${
                        i === activeImage ? 'border-brand-600' : 'border-transparent'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Détails */}
            <div>
              <span className="text-sm text-gray-400">{product.category.name}</span>
              <h1 className="mt-1 text-2xl font-bold text-gray-900">{product.title}</h1>

              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-3xl font-bold text-brand-600">
                  {formatPrice(product.price, product.currency)}
                </span>
                {product.compareAtPrice && (
                  <span className="text-lg text-gray-400 line-through">
                    {formatPrice(product.compareAtPrice, product.currency)}
                  </span>
                )}
              </div>

              <p className="mt-4 whitespace-pre-line text-gray-700">{product.description}</p>

              <p className="mt-2 text-sm text-gray-500">
                {product.stock > 0 ? `${product.stock} en stock` : 'Rupture de stock'}
              </p>

              {/* Vendeur */}
              <div className="mt-6 flex items-center justify-between rounded-xl border border-gray-200 p-4">
                <div>
                  <p className="flex items-center gap-1.5 font-medium text-gray-900">
                    {product.store.name}
                    {product.store.verificationStatus === 'VERIFIED' && (
                      <ShieldCheck size={15} className="text-green-600" />
                    )}
                  </p>
                  <p className="flex items-center gap-1 text-sm text-gray-500">
                    <Star size={13} className="fill-yellow-400 text-yellow-400" />
                    {product.store.averageRating.toFixed(1)} ({product.store.totalReviews} avis)
                  </p>
                </div>
                <button
                  onClick={() => setShowContactForm((v) => !v)}
                  className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <MessageCircle size={15} />
                  Contacter
                </button>
              </div>

              {showContactForm && (
                <div className="mt-3 rounded-xl border border-gray-200 p-4">
                  <textarea
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                  />
                  <button
                    onClick={handleSendContact}
                    disabled={sendingContact}
                    className="mt-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    {sendingContact ? 'Envoi…' : 'Envoyer le message'}
                  </button>
                </div>
              )}
              {contactResult && <p className="mt-2 text-sm text-gray-600">{contactResult}</p>}

              {/* Ajout au panier */}
              <div className="mt-6 flex items-center gap-4">
                <div className="flex items-center rounded-lg border border-gray-300">
                  <button
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-2 text-gray-500 hover:text-gray-700"
                    aria-label="Diminuer la quantité"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="w-8 text-center text-sm font-medium">{quantity}</span>
                  <button
                    onClick={() => setQuantity((q) => Math.min(product.stock || 1, q + 1))}
                    className="p-2 text-gray-500 hover:text-gray-700"
                    aria-label="Augmenter la quantité"
                  >
                    <Plus size={16} />
                  </button>
                </div>

                <button
                  onClick={handleAddToCart}
                  disabled={addingToCart || product.stock === 0}
                  className="flex-1 rounded-lg bg-brand-600 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {addingToCart ? 'Ajout…' : 'Ajouter au panier'}
                </button>
              </div>
              {cartMessage && <p className="mt-2 text-sm text-gray-600">{cartMessage}</p>}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
