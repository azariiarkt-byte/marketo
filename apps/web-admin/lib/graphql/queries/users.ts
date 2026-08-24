export const ADMIN_USERS_QUERY = /* GraphQL */ `
  query AdminUsers($search: String) {
    adminUsers(search: $search) {
      id
      firstName
      lastName
      email
      phone
      role
      status
      adminPermissions
      createdAt
    }
  }
`;

export const UPDATE_ADMIN_PERMISSIONS_MUTATION = /* GraphQL */ `
  mutation UpdateAdminPermissions($userId: ID!, $permissions: [AdminPermission!]!) {
    updateAdminPermissions(userId: $userId, permissions: $permissions) {
      id
      adminPermissions
    }
  }
`;

export const UPDATE_USER_ROLE_MUTATION = /* GraphQL */ `
  mutation UpdateUserRole($userId: ID!, $input: UpdateUserRoleInput!) {
    updateUserRole(userId: $userId, input: $input) {
      id
      role
    }
  }
`;

export const UPDATE_USER_STATUS_MUTATION = /* GraphQL */ `
  mutation UpdateUserStatus($userId: ID!, $input: UpdateUserStatusInput!) {
    updateUserStatus(userId: $userId, input: $input) {
      id
      status
    }
  }
`;

export const ROLE_LABELS: Record<string, string> = {
  BUYER: 'Acheteur',
  SELLER: 'Vendeur',
  ADMIN: 'Administrateur',
};

export const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Actif',
  SUSPENDED: 'Suspendu',
  BANNED: 'Banni',
};

export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: 'BUYER' | 'SELLER' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED';
  adminPermissions: string[];
  createdAt: string;
}
