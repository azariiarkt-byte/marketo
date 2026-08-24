import Link from 'next/link';
import { ImageOff } from 'lucide-react';
import { HomepageProduct } from '../lib/graphql/queries/homepage';

function formatPrice(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}

export function ProductCard({ product }: { product: HomepageProduct }) {
  const image = product.images[0]?.url;

  return (
    <Link
      href={`/produit/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white transition hover:shadow-md"
    >
      <div className="flex aspect-square items-center justify-center bg-gray-100">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={product.title} className="h-full w-full object-cover" />
        ) : (
          <ImageOff className="text-gray-300" size={32} />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-xs text-gray-400">{product.category.name}</span>
        <h3 className="line-clamp-2 text-sm font-medium text-gray-900">{product.title}</h3>
        <p className="mt-auto text-base font-semibold text-brand-600">
          {formatPrice(product.price, product.currency)}
        </p>
      </div>
    </Link>
  );
}
