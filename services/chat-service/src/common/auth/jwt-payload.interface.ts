// Payload signé par auth-service au login/register (voir auth.service.ts).
// storeId n'est présent que pour les utilisateurs SELLER — évite à catalogue-service
// (base séparée) d'avoir à interroger auth-service pour connaître la boutique du vendeur.
export interface JwtPayload {
  sub: string; // userId
  role: 'BUYER' | 'SELLER' | 'ADMIN';
  storeId?: string;
}

export interface RequestUser {
  id: string;
  role: 'BUYER' | 'SELLER' | 'ADMIN';
  storeId?: string;
}
