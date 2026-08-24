import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent } from '@nestjs/graphql';
import { UseGuards, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProductType } from './types/product.type';
import { ReportType } from './types/report.type';
import { UserRef } from './types/external-refs.type';
import { PaginationInput } from './dto/product.input';
import { RejectProductInput } from './dto/moderation.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { PermissionsGuard } from '../../common/auth/permissions.guard';
import { RequirePermission } from '../../common/auth/require-permission.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

@Resolver()
@UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
@Roles('ADMIN')
@RequirePermission('MODERATE_CONTENT')
export class AdminModerationResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => [ProductType])
  async adminPendingProducts(@Args('pagination', { nullable: true }) pagination?: PaginationInput) {
    return this.prisma.product.findMany({
      where: { status: 'PENDING' },
      include: { images: { orderBy: { position: 'asc' } }, category: true },
      take: pagination?.take ?? 20,
      skip: pagination?.skip ?? 0,
      orderBy: { createdAt: 'asc' }, // les plus anciennes en attente d'abord
    });
  }

  @Mutation(() => ProductType)
  async approveProduct(@Args('id', { type: () => ID }) id: string) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException('Annonce introuvable');

    return this.prisma.product.update({
      where: { id },
      data: { status: 'ACTIVE', moderationNote: null },
      include: { images: { orderBy: { position: 'asc' } }, category: true },
    });
  }

  @Mutation(() => ProductType)
  async rejectProduct(@Args('id', { type: () => ID }) id: string, @Args('input') input: RejectProductInput) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException('Annonce introuvable');

    // SUSPENDED plutôt qu'ARCHIVED : le vendeur peut corriger et la refaire
    // passer en modération (voir updateProduct qui repasse en PENDING), une
    // annonce archivée est, elle, considérée comme définitivement retirée par le vendeur.
    return this.prisma.product.update({
      where: { id },
      data: { status: 'SUSPENDED', moderationNote: input.reason },
      include: { images: { orderBy: { position: 'asc' } }, category: true },
    });
  }

  @Query(() => [ReportType])
  async adminReports(@Args('pagination', { nullable: true }) pagination?: PaginationInput) {
    return this.prisma.report.findMany({
      where: { status: 'OPEN' },
      include: { product: { include: { images: { orderBy: { position: 'asc' } }, category: true } } },
      take: pagination?.take ?? 20,
      skip: pagination?.skip ?? 0,
      orderBy: { createdAt: 'asc' },
    });
  }

  @Mutation(() => ReportType)
  async resolveReport(
    @CurrentUser() currentUser: RequestUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('alsoSuspendProduct', { type: () => Boolean, defaultValue: false }) alsoSuspendProduct: boolean,
  ) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('Signalement introuvable');

    if (alsoSuspendProduct) {
      await this.prisma.product.update({
        where: { id: report.productId },
        data: { status: 'SUSPENDED', moderationNote: `Suspendue suite à un signalement (${report.reason})` },
      });
    }

    return this.prisma.report.update({
      where: { id },
      data: { status: 'RESOLVED', resolvedBy: currentUser.id, resolvedAt: new Date() },
      include: { product: { include: { images: { orderBy: { position: 'asc' } }, category: true } } },
    });
  }

  @Mutation(() => ReportType)
  async dismissReport(@CurrentUser() currentUser: RequestUser, @Args('id', { type: () => ID }) id: string) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('Signalement introuvable');

    return this.prisma.report.update({
      where: { id },
      data: { status: 'DISMISSED', resolvedBy: currentUser.id, resolvedAt: new Date() },
      include: { product: { include: { images: { orderBy: { position: 'asc' } }, category: true } } },
    });
  }
}

// Champ séparé (pas de guard nécessaire ici : il hérite du contexte de la query
// parente déjà protégée ADMIN ci-dessus).
@Resolver(() => ReportType)
export class ReportFieldsResolver {
  @ResolveField(() => UserRef)
  reportedBy(@Parent() report: Omit<ReportType, 'reportedBy'> & { reportedBy: string }) {
    return { id: report.reportedBy };
  }
}
