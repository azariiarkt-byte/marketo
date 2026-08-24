export const HOMEPAGE_QUERY = /* GraphQL */ `
  query Homepage($filter: ProductFilterInput, $pagination: PaginationInput) {
    products(filter: $filter, pagination: $pagination) {
      id
      title
      price
      currency
      images {
        url
      }
      category {
        id
        name
      }
    }
    categories {
      id
      name
      slug
      icon
    }
  }
`;

export interface HomepageProduct {
  id: string;
  title: string;
  price: number;
  currency: string;
  images: { url: string }[];
  category: { id: string; name: string };
}

export interface HomepageCategory {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
}

export interface HomepageData {
  products: HomepageProduct[];
  categories: HomepageCategory[];
}
