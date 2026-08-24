import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../../application/auth.service';
import { UserType } from './types/user.type';
import { AdminPermission } from './types/admin-permission.type';
import { UpdateUserRoleInput, UpdateUserStatusInput } from './dto/admin-user.input';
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
@RequirePermission('MANAGE_USERS')
export class AdminUserResolver {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  // Pas de pagination dédiée ici (contrairement au catalogue) : la volumétrie
  // utilisateurs d'un MVP reste gérable avec un simple "take" — à revoir si la
  // base grossit significativement.
  @Query(() => [UserType])
  async adminUsers(@Args('search', { nullable: true }) search?: string) {
    return this.prisma.user.findMany({
      where: search
        ? {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Mutation(() => UserType)
  async updateUserRole(
    @CurrentUser() admin: RequestUser,
    @Args('userId', { type: () => ID }) userId: string,
    @Args('input') input: UpdateUserRoleInput,
  ) {
    if (userId === admin.id) {
      throw new ForbiddenException('Tu ne peux pas changer ton propre rôle');
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Utilisateur introuvable');

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        role: input.role,
        // En quittant le rôle ADMIN, on retire aussi ses permissions — elles
        // n'ont aucun sens pour un BUYER/SELLER et éviteront un JWT bâtard
        // si jamais il est repromu plus tard sans qu'on y repense.
        ...(input.role !== 'ADMIN' && { adminPermissions: [] }),
      },
    });
  }

  @Mutation(() => UserType)
  async updateUserStatus(
    @CurrentUser() admin: RequestUser,
    @Args('userId', { type: () => ID }) userId: string,
    @Args('input') input: UpdateUserStatusInput,
  ) {
    if (userId === admin.id) {
      throw new ForbiddenException('Tu ne peux pas changer le statut de ton propre compte');
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Utilisateur introuvable');

    const updated = await this.prisma.user.update({ where: { id: userId }, data: { status: input.status } });

    if (input.status !== 'ACTIVE') {
      // Un compte suspendu/banni ne doit pas pouvoir continuer à rafraîchir
      // son access token pour rester connecté malgré la sanction.
      await this.authService.revokeAllUserTokens(userId);
    }

    return updated;
  }

  // Réservé aux comptes déjà ADMIN — changer les permissions d'un BUYER/SELLER
  // n'aurait aucun effet (elles ne sont vérifiées que pour role=ADMIN).
  @Mutation(() => UserType)
  async updateAdminPermissions(
    @CurrentUser() admin: RequestUser,
    @Args('userId', { type: () => ID }) userId: string,
    @Args('permissions', { type: () => [AdminPermission] }) permissions: AdminPermission[],
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    if (user.role !== 'ADMIN') {
      throw new ForbiddenException("Cet utilisateur n'est pas administrateur");
    }

    const updated = await this.prisma.user.update({ where: { id: userId }, data: { adminPermissions: permissions } });

    // Comme pour storeId : le JWT déjà émis garde les anciennes permissions
    // jusqu'au prochain refresh (max 15 min) — pas un bug, un compromis assumé
    // du design stateless (voir jwt-payload.interface.ts).
    return updated;
  }
}
