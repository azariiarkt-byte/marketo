import { registerEnumType } from '@nestjs/graphql';

// Uniquement pertinent pour role=ADMIN. Un admin sans aucune de ces permissions
// garde l'accès aux écrans qui ne nécessitent que @Roles('ADMIN') (ex: le
// tableau de bord), mais pas aux actions gated par @RequirePermission(...).
export enum AdminPermission {
  MANAGE_USERS = 'MANAGE_USERS', // changer rôle/statut des comptes
  MODERATE_CONTENT = 'MODERATE_CONTENT', // annonces + signalements
  MANAGE_CATEGORIES = 'MANAGE_CATEGORIES',
  MANAGE_PAYMENTS = 'MANAGE_PAYMENTS', // consulter les transactions + rembourser
  VERIFY_KYC = 'VERIFY_KYC', // documents + vérification boutique
}
registerEnumType(AdminPermission, { name: 'AdminPermission' });
