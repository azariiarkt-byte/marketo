import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent } from '@nestjs/graphql';
import { UseGuards, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { VerificationDocumentGqlType } from './types/verification-document.type';
import { RejectDocumentInput } from './dto/moderation.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { PermissionsGuard } from '../../common/auth/permissions.guard';
import { RequirePermission } from '../../common/auth/require-permission.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

@Resolver(() => VerificationDocumentGqlType)
export class VerificationDocumentResolver {
  constructor(private readonly prisma: PrismaService) {}

  // Le vendeur consulte ses propres documents et leur statut (pour savoir quoi
  // re-uploader en cas de rejet — voir rejectReason). Pas de @RequirePermission
  // ici : ce n'est pas une action admin, PermissionsGuard rejetterait à tort un
  // SELLER qui n'a par définition aucune permission admin.
  @Query(() => [VerificationDocumentGqlType])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles('SELLER')
  async myVerificationDocuments(@CurrentUser() user: RequestUser) {
    return this.prisma.verificationDocument.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Query(() => [VerificationDocumentGqlType])
  @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @RequirePermission('VERIFY_KYC')
  async adminPendingDocuments() {
    return this.prisma.verificationDocument.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
    });
  }

  @Mutation(() => VerificationDocumentGqlType)
  @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @RequirePermission('VERIFY_KYC')
  async approveVerificationDocument(
    @CurrentUser() admin: RequestUser,
    @Args('id', { type: () => ID }) id: string,
  ) {
    const doc = await this.prisma.verificationDocument.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('Document introuvable');

    return this.prisma.verificationDocument.update({
      where: { id },
      data: { status: 'VERIFIED', reviewedBy: admin.id, reviewedAt: new Date(), rejectReason: null },
    });
  }

  @Mutation(() => VerificationDocumentGqlType)
  @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @RequirePermission('VERIFY_KYC')
  async rejectVerificationDocument(
    @CurrentUser() admin: RequestUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: RejectDocumentInput,
  ) {
    const doc = await this.prisma.verificationDocument.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('Document introuvable');

    return this.prisma.verificationDocument.update({
      where: { id },
      data: { status: 'REJECTED', reviewedBy: admin.id, reviewedAt: new Date(), rejectReason: input.reason },
    });
  }

  @ResolveField()
  owner(@Parent() doc: VerificationDocumentGqlType & { userId: string }) {
    return this.prisma.user.findUnique({ where: { id: doc.userId } });
  }
}
