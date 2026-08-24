export const CHECKOUT_MUTATION = /* GraphQL */ `
  mutation Checkout($input: CheckoutInput!) {
    checkout(input: $input) {
      id
      orderNumber
      total
      currency
      seller {
        id
        firstName
        lastName
      }
    }
  }
`;

export const INITIATE_PAYMENT_MUTATION = /* GraphQL */ `
  mutation InitiatePayment($input: InitiatePaymentInput!) {
    initiatePayment(input: $input) {
      id
      status
      provider
      checkoutUrl
    }
  }
`;

export type PaymentProvider = 'ORANGE_MONEY' | 'MVOLA' | 'AIRTEL_MONEY' | 'CASH_ON_DELIVERY';

export interface CreatedOrder {
  id: string;
  orderNumber: string;
  total: number;
  currency: string;
  seller: { id: string; firstName: string; lastName: string };
}

export interface CheckoutData {
  checkout: CreatedOrder[];
}

export interface InitiatePaymentResult {
  initiatePayment: {
    id: string;
    status: string;
    provider: PaymentProvider;
    checkoutUrl: string | null;
  };
}
