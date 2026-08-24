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
import { CloudinaryService, CloudinaryFolder } from '../../infrastructure/cloudinary/cloudinary.service';
import { HttpAuthGuard } from '../../common/auth/http-auth.guard';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

const VALID_TYPES = ['CIN_RECTO', 'CIN_VERSO', 'SELFIE', 'PROOF_OF_ADDRESS'];

// Upload multipart : comme pour les images produit dans catalogue-service, ça
// ne passe pas par GraphQL (mal adapté aux fichiers binaires sans plugin dédié).
// Dossier Cloudinary dédié (KYC_DOCUMENTS) : à terme, à passer en accès signé/
// restreint plutôt qu'en URL publique comme les photos produit — ce sont des
// pièces d'identité, pas des photos d'annonce (voir note dans cloudinary.service.ts).
@Controller('verification-documents')
@UseGuards(HttpAuthGuard)
export class VerificationDocumentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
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

    const uploaded = await this.cloudinary.uploadImage(file, CloudinaryFolder.KYC_DOCUMENTS);

    // Un nouvel upload du même type remplace le précédent (ex: le vendeur
    // corrige sa photo de CIN après un rejet) plutôt que d'en empiler un nouveau.
    const existing = await this.prisma.verificationDocument.findFirst({
      where: { userId: currentUser.id, type },
    });

    if (existing) {
      await this.cloudinary.deleteImage(existing.filePublicId).catch(() => undefined);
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
