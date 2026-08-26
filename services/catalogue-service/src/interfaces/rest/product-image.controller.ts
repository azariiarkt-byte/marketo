import {
  Controller,
  Post,
  Delete,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PrismaService } from '../../prisma/prisma.service';
import { LocalStorageService, UploadFolder } from '../../infrastructure/local-storage/local-storage.service';
import { HttpAuthGuard } from '../../common/auth/http-auth.guard';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

// Upload multipart : ça ne passe pas par GraphQL (qui gère mal les fichiers
// binaires sans plugin dédié type graphql-upload) — un controller REST classique
// est le choix le plus simple ici, à côté du schéma fédéré.
@Controller('products/:productId/images')
@UseGuards(HttpAuthGuard)
export class ProductImageController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: LocalStorageService,
  ) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @CurrentUser() currentUser: RequestUser,
    @Param('productId') productId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const product = await this.assertOwnership(productId, currentUser.id);

    if (!file) throw new BadRequestException('Aucun fichier reçu (champ attendu: "file")');

    const uploaded = await this.storage.uploadImage(file, UploadFolder.PRODUCTS);

    const currentMaxPosition = await this.prisma.productImage.count({ where: { productId } });

    return this.prisma.productImage.create({
      data: {
        productId: product.id,
        url: uploaded.url,
        publicId: uploaded.publicId,
        width: uploaded.width,
        height: uploaded.height,
        position: currentMaxPosition,
      },
    });
  }

  @Delete(':imageId')
  async remove(
    @CurrentUser() currentUser: RequestUser,
    @Param('productId') productId: string,
    @Param('imageId') imageId: string,
  ) {
    await this.assertOwnership(productId, currentUser.id);

    const image = await this.prisma.productImage.findUnique({ where: { id: imageId } });
    if (!image || image.productId !== productId) {
      throw new NotFoundException('Image introuvable pour cette annonce');
    }

    // On supprime d'abord le fichier sur disque : si ça échoue, on préfère garder
    // l'entrée en base (récupérable) plutôt qu'un fichier orphelin sur le volume
    // sans plus aucune référence pour le retrouver et le nettoyer un jour.
    await this.storage.deleteImage(image.publicId);
    await this.prisma.productImage.delete({ where: { id: imageId } });

    return { deleted: true };
  }

  private async assertOwnership(productId: string, sellerId: string) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException('Annonce introuvable');
    if (product.sellerId !== sellerId) {
      throw new ForbiddenException("Cette annonce ne t'appartient pas");
    }
    return product;
  }
}
