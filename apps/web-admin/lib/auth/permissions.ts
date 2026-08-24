export const PERMISSION_LABELS: Record<string, string> = {
  MANAGE_USERS: 'Gestion des utilisateurs',
  MODERATE_CONTENT: 'Modération de contenu',
  MANAGE_CATEGORIES: 'Gestion des catégories',
  MANAGE_PAYMENTS: 'Gestion des paiements',
  VERIFY_KYC: 'Vérification KYC',
};

export const ALL_PERMISSIONS = Object.keys(PERMISSION_LABELS);
