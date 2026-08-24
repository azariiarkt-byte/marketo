export const MY_PRODUCTS_QUERY = /* GraphQL */ `
  query MyProducts {
    myProducts {
      id
      title
      price
      currency
      stock
      status
      createdAt
      images {
        url
      }
    }
  }
`;

export const PRODUCT_FORM_QUERY = /* GraphQL */ `
  query ProductForm($id: ID!) {
    product(id: $id) {
      id
      title
      description
      price
      compareAtPrice
      stock
      status
      currency
      category {
        id
      }
      images {
        id
        url
        position
      }
      seller {
        id
      }
    }
    categories {
      id
      name
    }
  }
`;

export const CATEGORIES_QUERY = /* GraphQL */ `
  query Categories {
    categories {
      id
      name
    }
  }
`;

export const CREATE_PRODUCT_MUTATION = /* GraphQL */ `
  mutation CreateProduct($input: CreateProductInput!) {
    createProduct(input: $input) {
      id
    }
  }
`;

export const UPDATE_PRODUCT_MUTATION = /* GraphQL */ `
  mutation UpdateProduct($id: ID!, $input: UpdateProductInput!) {
    updateProduct(id: $id, input: $input) {
      id
      status
    }
  }
`;

export const ARCHIVE_PRODUCT_MUTATION = /* GraphQL */ `
  mutation ArchiveProduct($id: ID!) {
    archiveProduct(id: $id) {
      id
      status
    }
  }
`;

export interface SellerProductListItem {
  id: string;
  title: string;
  price: number;
  currency: string;
  stock: number;
  status: string;
  createdAt: string;
  images: { url: string }[];
}

export interface MyProductsData {
  myProducts: SellerProductListItem[];
}

export interface Category {
  id: string;
  name: string;
}

export interface ProductFormData {
  product: {
    id: string;
    title: string;
    description: string;
    price: number;
    compareAtPrice: number | null;
    stock: number;
    status: string;
    currency: string;
    category: { id: string };
    images: { id: string; url: string; position: number }[];
    seller: { id: string };
  } | null;
  categories: Category[];
}
