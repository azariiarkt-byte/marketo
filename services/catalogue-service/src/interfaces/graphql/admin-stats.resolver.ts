import { Resolver, Query } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProductStatsType } from './types/admin-stats.type';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';

@Resolver()
export class AdminStatsResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => ProductStatsType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles('ADMIN')
  async adminProductStats(): Promise<ProductStatsType> {
    const [totalProducts, activeProducts, pendingProducts, reportedProducts, totalCategories] =
      await Promise.all([
        this.prisma.product.count(),
        this.prisma.product.count({ where: { status: 'ACTIVE' } }),
        this.prisma.product.count({ where: { status: 'PENDING' } }),
        this.prisma.report.count({ where: { status: 'OPEN' } }),
        this.prisma.category.count(),
      ]);

    return { totalProducts, activeProducts, pendingProducts, reportedProducts, totalCategories };
  }
}
