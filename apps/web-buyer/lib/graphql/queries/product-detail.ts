export const PRODUCT_DETAIL_QUERY = /* GraphQL */ `
  query ProductDetail($id: ID!) {
    product(id: $id) {
      id
      title
      description
      price
      compareAtPrice
      currency
      stock
      status
      category {
        id
        name
      }
      images {
        id
        url
        position
      }
      seller {
        id
        firstName
        lastName
      }
      store {
        id
        name
        slug
        averageRating
        totalReviews
        verificationStatus
      }
    }
  }
`;

export interface ProductDetailData {
  product: {
    id: string;
    title: string;
    description: string;
    price: number;
    compareAtPrice: number | null;
    currency: string;
    stock: number;
    status: string;
    category: { id: string; name: string };
    images: { id: string; url: string; position: number }[];
    seller: { id: string; firstName: string; lastName: string };
    store: {
      id: string;
      name: string;
      slug: string;
      averageRating: number;
      totalReviews: number;
      verificationStatus: string;
    };
  } | null;
}

export const ADD_TO_CART_MUTATION = /* GraphQL */ `
  mutation AddToCart($input: AddToCartInput!) {
    addToCart(input: $input) {
      id
    }
  }
`;

export const START_CONVERSATION_MUTATION = /* GraphQL */ `
  mutation StartConversation($input: StartConversationInput!) {
    startConversation(input: $input) {
      id
    }
  }
`;
