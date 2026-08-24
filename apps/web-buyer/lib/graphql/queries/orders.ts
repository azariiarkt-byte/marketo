export const MY_ORDERS_QUERY = /* GraphQL */ `
  query MyOrders {
    myOrders {
      id
      orderNumber
      status
      total
      currency
      createdAt
      items {
        id
        productTitle
        quantity
      }
    }
  }
`;

export const ORDER_DETAIL_QUERY = /* GraphQL */ `
  query OrderDetail($id: ID!) {
    order(id: $id) {
      id
      orderNumber
      status
      subtotal
      deliveryFee
      total
      currency
      deliveryAddress
      deliveryCity
      createdAt
      seller {
        id
        firstName
        lastName
      }
      items {
        id
        productTitle
        productImageUrl
        quantity
        unitPrice
        lineTotal
      }
      payment {
        id
        status
        provider
        checkoutUrl
      }
    }
  }
`;

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'En attente',
  CONFIRMED: 'Confirmée',
  IN_DELIVERY: 'En livraison',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
  DISPUTED: 'Litige',
};

export const ORDER_STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-blue-50 text-blue-600',
  CONFIRMED: 'bg-green-50 text-green-600',
  IN_DELIVERY: 'bg-purple-50 text-purple-600',
  DELIVERED: 'bg-gray-100 text-gray-600',
  CANCELLED: 'bg-red-50 text-red-600',
  DISPUTED: 'bg-orange-50 text-orange-600',
};

export interface OrderListItem {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  currency: string;
  createdAt: string;
  items: { id: string; productTitle: string; quantity: number }[];
}

export interface MyOrdersData {
  myOrders: OrderListItem[];
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  currency: string;
  deliveryAddress: string;
  deliveryCity: string;
  createdAt: string;
  seller: { id: string; firstName: string; lastName: string };
  items: {
    id: string;
    productTitle: string;
    productImageUrl: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  payment: { id: string; status: string; provider: string; checkoutUrl: string | null } | null;
}

export interface OrderDetailData {
  order: OrderDetail | null;
}
