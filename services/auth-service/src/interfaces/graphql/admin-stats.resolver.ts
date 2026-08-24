import { Resolver, Query } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UserStatsType } from './types/admin-stats.type';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';

@Resolver()
export class AdminStatsResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => UserStatsType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles('ADMIN')
  async adminUserStats(): Promise<UserStatsType> {
    const [totalUsers, totalBuyers, totalSellers, verifiedStores, pendingStoreVerifications] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { role: 'BUYER' } }),
        this.prisma.user.count({ where: { role: 'SELLER' } }),
        this.prisma.store.count({ where: { verificationStatus: 'VERIFIED' } }),
        this.prisma.store.count({ where: { verificationStatus: 'PENDING' } }),
      ]);

    return { totalUsers, totalBuyers, totalSellers, verifiedStores, pendingStoreVerifications };
  }
}
