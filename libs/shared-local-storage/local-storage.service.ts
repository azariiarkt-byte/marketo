// libs/shared-local-storage/local-storage.service.ts
//
// Version de référence, copiée telle quelle dans chaque service qui en a
// besoin (auth-service, catalogue-service) car chaque service est buildé
// dans son propre contexte Docker isolé (./services/<nom>) : /libs n'est
// pas accessible au moment du build (voir note équivalente dans le README
// à propos de src/common/auth/). Passer à un vrai partage (npm workspaces +
// contexte Docker élargi à la racine) est possible plus tard.
//
// Remplace l'ancien CloudinaryService : les fichiers sont écrits sur disque
// dans UPLOAD_ROOT (monté sur un volume Docker nommé pour survivre aux
// redémarrages des conteneurs, voir docker-compose.yml) et servis en
// statique par CE MÊME service via app.useStaticAssets() (voir main.ts),
// sous le préfixe /uploads. Le champ "url" retourné est une URL absolue
// (ex: http://localhost:3002/uploads/products/<uuid>.jpg), exactement comme
// Cloudinary renvoyait un "secure_url" absolu — aucun changement requis
// côté front, qui ne fait qu'afficher cette URL.
import { Injectable, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { join, resolve } from 'path';

// Un sous-dossier par type d'usage, comme avant avec les "folders" Cloudinary.
export enum UploadFolder {
  AVATARS = 'avatars',
  STORE_LOGOS = 'store-logos',
  PRODUCTS = 'products',
  REVIEWS = 'reviews',
  CHAT = 'chat',
  KYC_DOCUMENTS = 'kyc',
}

export interface UploadedImage {
  url: string;
  publicId: string; // chemin relatif du fichier (ex: "products/<uuid>.jpg"), utilisé pour la suppression
  width?: number;
  height?: number;
  format: string;
}

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 Mo
const ALLOWED_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const UPLOAD_ROOT = resolve(process.env.UPLOAD_DIR ?? join(process.cwd(), 'uploads'));
// Base publique utilisée pour construire l'URL absolue renvoyée au front,
// équivalent du "secure_url" que renvoyait Cloudinary. Doit correspondre à
// l'URL par laquelle le NAVIGATEUR joint ce service (pas le nom Docker interne).
const PUBLIC_URL = (process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 3002}`).replace(/\/+$/, '');

@Injectable()
export class LocalStorageService {
  async uploadImage(file: Express.Multer.File, folder: UploadFolder): Promise<UploadedImage> {
    this.validateFile(file);

    const extension = ALLOWED_MIME_TYPES[file.mimetype];
    const filename = `${randomUUID()}.${extension}`;
    const relativePath = `${folder}/${filename}`;
    const targetDir = join(UPLOAD_ROOT, folder);

    await mkdir(targetDir, { recursive: true });
    await writeFile(join(targetDir, filename), file.buffer);

    return {
      url: `${PUBLIC_URL}/uploads/${relativePath}`,
      publicId: relativePath,
      format: extension,
    };
  }

  async deleteImage(publicId: string): Promise<void> {
    if (!publicId) return;
    const targetPath = resolve(UPLOAD_ROOT, publicId);
    // Empêche toute tentative de sortir du dossier uploads (ex: "../../etc/passwd")
    if (!targetPath.startsWith(UPLOAD_ROOT)) return;
    await unlink(targetPath).catch(() => undefined); // idempotent : pas grave si déjà supprimé
  }

  private validateFile(file: Express.Multer.File): void {
    if (!file) throw new BadRequestException('Aucun fichier reçu');
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException('Image trop volumineuse (8 Mo max)');
    }
    if (!ALLOWED_MIME_TYPES[file.mimetype]) {
      throw new BadRequestException('Format non supporté (jpeg, png, webp uniquement)');
    }
  }
}
