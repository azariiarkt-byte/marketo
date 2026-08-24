export const ADMIN_DASHBOARD_QUERY = /* GraphQL */ `
  query AdminDashboard {
    adminUserStats {
      totalUsers
      totalBuyers
      totalSellers
      verifiedStores
      pendingStoreVerifications
    }
    adminProductStats {
      totalProducts
      activeProducts
      pendingProducts
      reportedProducts
      totalCategories
    }
  }
`;

export interface AdminDashboardData {
  adminUserStats: {
    totalUsers: number;
    totalBuyers: number;
    totalSellers: number;
    verifiedStores: number;
    pendingStoreVerifications: number;
  };
  adminProductStats: {
    totalProducts: number;
    activeProducts: number;
    pendingProducts: number;
    reportedProducts: number;
    totalCategories: number;
  };
}
