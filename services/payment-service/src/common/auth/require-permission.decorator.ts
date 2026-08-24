import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'adminPermissions';

// À utiliser EN PLUS de @Roles('ADMIN'), jamais à la place : ça affine encore
// l'accès parmi les admins, ça ne remplace pas la vérification de rôle.
export const RequirePermission = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);
