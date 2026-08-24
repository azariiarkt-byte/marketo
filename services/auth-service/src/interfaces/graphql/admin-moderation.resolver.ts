import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StoreType } from './types/store.type';
import { RejectStoreInput } from './dto/moderation.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { PermissionsGuard } from '../../common/auth/permissions.guard';
import { RequirePermission } from '../../common/auth/require-permission.decorator';

// Vérification de boutique simplifiée : pas encore de revue des documents KYC
// (VerificationDocument existe en base mais n'a pas d'écran dédié) — un admin
// vérifie ici la boutique dans son ensemble, à affiner plus tard avec une
// vraie revue pièce par pièce si besoin.
@Resolver()
@UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
@Roles('ADMIN')
@RequirePermission('VERIFY_KYC')
export class AdminModerationResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => [StoreType])
  async adminPendingStores() {
    return this.prisma.store.findMany({
      where: { verificationStatus: { in: ['UNVERIFIED', 'PENDING'] } },
      orderBy: { createdAt: 'asc' },
    });
  }

  @Mutation(() => StoreType)
  async verifyStore(@Args('id', { type: () => ID }) id: string) {
    const store = await this.prisma.store.findUnique({ where: { id } });
    if (!store) throw new NotFoundException('Boutique introuvable');

    return this.prisma.store.update({
      where: { id },
      data: { verificationStatus: 'VERIFIED', verifiedAt: new Date(), verificationNote: null },
    });
  }

  @Mutation(() => StoreType)
  async rejectStore(@Args('id', { type: () => ID }) id: string, @Args('input') input: RejectStoreInput) {
    const store = await this.prisma.store.findUnique({ where: { id } });
    if (!store) throw new NotFoundException('Boutique introuvable');

    return this.prisma.store.update({
      where: { id },
      data: { verificationStatus: 'REJECTED', verificationNote: input.reason },
    });
  }
}
