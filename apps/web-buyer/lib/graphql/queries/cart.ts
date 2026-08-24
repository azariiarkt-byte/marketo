export const MY_CART_QUERY = /* GraphQL */ `
  query MyCart {
    myCart {
      id
      items {
        id
        quantity
        unitPrice
        product {
          id
          title
          currency
          images {
            url
          }
        }
        seller {
          id
          firstName
          lastName
        }
      }
    }
  }
`;

export const ADD_TO_CART_MUTATION = /* GraphQL */ `
  mutation AddToCart($input: AddToCartInput!) {
    addToCart(input: $input) {
      id
      items {
        id
        quantity
      }
    }
  }
`;

export const REMOVE_FROM_CART_MUTATION = /* GraphQL */ `
  mutation RemoveFromCart($cartItemId: ID!) {
    removeFromCart(cartItemId: $cartItemId) {
      id
      items {
        id
      }
    }
  }
`;

export interface CartItemData {
  id: string;
  quantity: number;
  unitPrice: number;
  product: { id: string; title: string; currency: string; images: { url: string }[] };
  seller: { id: string; firstName: string; lastName: string };
}

export interface MyCartData {
  myCart: { id: string; items: CartItemData[] } | null;
}
