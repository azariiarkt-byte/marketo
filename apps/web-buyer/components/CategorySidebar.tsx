import { Grid3x3 } from 'lucide-react';
import { HomepageCategory } from '../lib/graphql/queries/homepage';

export function CategorySidebar({
  categories,
  selectedCategoryId,
  onSelect,
}: {
  categories: HomepageCategory[];
  selectedCategoryId: string | null;
  onSelect: (categoryId: string | null) => void;
}) {
  return (
    <nav className="w-56 shrink-0">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900">
        <Grid3x3 size={16} />
        Catégories
      </h2>
      <ul className="space-y-1">
        <li>
          <button
            onClick={() => onSelect(null)}
            className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
              selectedCategoryId === null
                ? 'bg-brand-50 font-medium text-brand-700'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Toutes les catégories
          </button>
        </li>
        {categories.map((category) => (
          <li key={category.id}>
            <button
              onClick={() => onSelect(category.id)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                selectedCategoryId === category.id
                  ? 'bg-brand-50 font-medium text-brand-700'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {category.name}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
