// Payload signé par auth-service au login/register (voir auth.service.ts).
// storeId n'est présent que pour les utilisateurs SELLER — évite à catalogue-service
// (base séparée) d'avoir à interroger auth-service pour connaître la boutique du vendeur.
// permissions n'est présent que pour les utilisateurs ADMIN — permissions fines
// au-delà du rôle (voir AdminPermission côté auth-service). Comme storeId, c'est
// figé dans le JWT jusqu'au prochain refresh (max 15 min) si un admin change
// les droits d'un autre admin pendant que son token est encore valide.
export interface JwtPayload {
  sub: string; // userId
  role: 'BUYER' | 'SELLER' | 'ADMIN';
  storeId?: string;
  permissions?: string[];
}

export interface RequestUser {
  id: string;
  role: 'BUYER' | 'SELLER' | 'ADMIN';
  storeId?: string;
  permissions?: string[];
}
