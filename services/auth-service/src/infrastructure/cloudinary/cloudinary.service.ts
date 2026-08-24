// libs/shared-cloudinary/src/cloudinary.service.ts
import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { Readable } from 'stream';
import { CLOUDINARY_PROVIDER } from './cloudinary.config';

// Un "folder" par type d'usage : facilite le nettoyage et les quotas dans le dashboard Cloudinary
export enum CloudinaryFolder {
  AVATARS = 'marketo/avatars',
  STORE_LOGOS = 'marketo/store-logos',
  PRODUCTS = 'marketo/products',
  REVIEWS = 'marketo/reviews',
  CHAT = 'marketo/chat',
  KYC_DOCUMENTS = 'marketo/kyc', // sensible : accès restreint, voir note plus bas
}

export interface UploadedImage {
  url: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
}

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 Mo
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

@Injectable()
export class CloudinaryService {
  constructor(@Inject(CLOUDINARY_PROVIDER) private readonly _configured: unknown) {}

  async uploadImage(
    file: Express.Multer.File,
    folder: CloudinaryFolder,
    options?: { publicId?: string; eager?: string[] },
  ): Promise<UploadedImage> {
    this.validateFile(file);

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: options?.publicId,
          resource_type: 'image',
          // Transformation appliquée à l'upload : limite la taille max stockée
          transformation: [{ width: 2000, height: 2000, crop: 'limit' }],
          // Variantes pré-générées (ex: thumbnail pour les listes d'annonces)
          eager: options?.eager ?? [
            'w_400,h_400,c_fill,q_auto,f_auto', // thumbnail carte produit
            'w_1200,c_limit,q_auto,f_auto',     // vue détail
          ],
        },
        (error, result?: UploadApiResponse) => {
          if (error || !result) {
            return reject(new BadRequestException(`Échec de l'upload Cloudinary: ${error?.message}`));
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            width: result.width,
            height: result.height,
            format: result.format,
          });
        },
      );

      Readable.from(file.buffer).pipe(uploadStream);
    });
  }

  async deleteImage(publicId: string): Promise<void> {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  }

  // Génère une URL transformée à la volée (resize/format) sans re-upload
  getOptimizedUrl(publicId: string, width: number, height?: number): string {
    return cloudinary.url(publicId, {
      width,
      height,
      crop: 'fill',
      quality: 'auto',
      fetch_format: 'auto',
      secure: true,
    });
  }

  private validateFile(file: Express.Multer.File): void {
    if (!file) throw new BadRequestException('Aucun fichier reçu');
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException('Image trop volumineuse (8 Mo max)');
    }
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException('Format non supporté (jpeg, png, webp uniquement)');
    }
  }
}
