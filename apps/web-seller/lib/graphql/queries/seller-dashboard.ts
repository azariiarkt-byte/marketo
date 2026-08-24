export const SELLER_DASHBOARD_QUERY = /* GraphQL */ `
  query SellerDashboard {
    myProducts {
      id
      title
      price
      currency
      status
      createdAt
      images {
        url
      }
    }
    myOrders {
      id
      orderNumber
      status
      total
      currency
      createdAt
    }
  }
`;

export interface SellerProduct {
  id: string;
  title: string;
  price: number;
  currency: string;
  status: 'DRAFT' | 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'SOLD_OUT' | 'ARCHIVED';
  createdAt: string;
  images: { url: string }[];
}

export interface SellerOrder {
  id: string;
  orderNumber: string;
  status: 'PENDING' | 'CONFIRMED' | 'IN_DELIVERY' | 'DELIVERED' | 'CANCELLED' | 'DISPUTED';
  total: number;
  currency: string;
  createdAt: string;
}

export interface SellerDashboardData {
  myProducts: SellerProduct[];
  myOrders: SellerOrder[];
}
