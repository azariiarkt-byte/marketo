export const ADMIN_PAYMENTS_QUERY = /* GraphQL */ `
  query AdminPayments($status: PaymentStatus, $provider: PaymentProvider) {
    adminPayments(status: $status, provider: $provider) {
      id
      provider
      status
      amount
      currency
      initiatedAt
      completedAt
      failureReason
      order {
        id
      }
      buyer {
        id
        firstName
        lastName
      }
      seller {
        id
        firstName
        lastName
      }
    }
  }
`;

export const PROVIDER_LABELS: Record<string, string> = {
  ORANGE_MONEY: 'Orange Money',
  MVOLA: 'Mvola',
  AIRTEL_MONEY: 'Airtel Money',
  CARD: 'Carte',
  CASH_ON_DELIVERY: 'Livraison',
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'En attente',
  PROCESSING: 'En cours',
  SUCCEEDED: 'Réussi',
  FAILED: 'Échoué',
  REFUNDED: 'Remboursé',
};

export const PAYMENT_STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-blue-50 text-blue-600',
  PROCESSING: 'bg-purple-50 text-purple-600',
  SUCCEEDED: 'bg-green-50 text-green-600',
  FAILED: 'bg-red-50 text-red-600',
  REFUNDED: 'bg-gray-100 text-gray-600',
};

export const REFUND_PAYMENT_MUTATION = /* GraphQL */ `
  mutation RefundPayment($id: ID!, $reason: String!) {
    refundPayment(id: $id, reason: $reason) {
      id
      status
    }
  }
`;

export interface AdminPayment {
  id: string;
  provider: string;
  status: string;
  amount: number;
  currency: string;
  initiatedAt: string;
  completedAt: string | null;
  failureReason: string | null;
  order: { id: string };
  buyer: { id: string; firstName: string; lastName: string };
  seller: { id: string; firstName: string; lastName: string };
}
