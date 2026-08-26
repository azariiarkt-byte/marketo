import {
  Controller,
  Post,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PrismaService } from '../../prisma/prisma.service';
import { LocalStorageService, UploadFolder } from '../../infrastructure/local-storage/local-storage.service';
import { HttpAuthGuard } from '../../common/auth/http-auth.guard';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

const VALID_TYPES = ['CIN_RECTO', 'CIN_VERSO', 'SELFIE', 'PROOF_OF_ADDRESS'];

// Upload multipart : comme pour les images produit dans catalogue-service, ça
// ne passe pas par GraphQL (mal adapté aux fichiers binaires sans plugin dédié).
// Dossier dédié (KYC_DOCUMENTS) : à terme, à passer en accès protégé (JWT + rôle)
// plutôt qu'en statique public comme les photos produit — ce sont des pièces
// d'identité, pas des photos d'annonce (voir note dans local-storage.service.ts).
@Controller('verification-documents')
@UseGuards(HttpAuthGuard)
export class VerificationDocumentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: LocalStorageService,
  ) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @CurrentUser() currentUser: RequestUser,
    @Body('type') type: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (currentUser.role !== 'SELLER') {
      throw new ForbiddenException('Seuls les vendeurs soumettent des documents de vérification');
    }
    if (!VALID_TYPES.includes(type)) {
      throw new BadRequestException(`Type de document invalide (attendu: ${VALID_TYPES.join(', ')})`);
    }
    if (!file) throw new BadRequestException('Aucun fichier reçu (champ attendu: "file")');

    const uploaded = await this.storage.uploadImage(file, UploadFolder.KYC_DOCUMENTS);

    // Un nouvel upload du même type remplace le précédent (ex: le vendeur
    // corrige sa photo de CIN après un rejet) plutôt que d'en empiler un nouveau.
    const existing = await this.prisma.verificationDocument.findFirst({
      where: { userId: currentUser.id, type },
    });

    if (existing) {
      await this.storage.deleteImage(existing.filePublicId).catch(() => undefined);
      return this.prisma.verificationDocument.update({
        where: { id: existing.id },
        data: {
          fileUrl: uploaded.url,
          filePublicId: uploaded.publicId,
          status: 'PENDING',
          reviewedBy: null,
          reviewedAt: null,
          rejectReason: null,
        },
      });
    }

    return this.prisma.verificationDocument.create({
      data: {
        userId: currentUser.id,
        type,
        fileUrl: uploaded.url,
        filePublicId: uploaded.publicId,
        status: 'PENDING',
      },
    });
  }
}
