import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent } from '@nestjs/graphql';
import { UseGuards, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CategoryType } from './types/category.type';
import { CreateCategoryInput, UpdateCategoryInput } from './dto/category.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { PermissionsGuard } from '../../common/auth/permissions.guard';
import { RequirePermission } from '../../common/auth/require-permission.decorator';

@Resolver(() => CategoryType)
export class AdminCategoryResolver {
  constructor(private readonly prisma: PrismaService) {}

  // Toutes les catégories (y compris sous-catégories) avec leur nombre de
  // produits — la query publique "categories" ne renvoie que les catégories
  // racines, insuffisant pour une vue de gestion complète.
  @Query(() => [CategoryType])
  @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @RequirePermission('MANAGE_CATEGORIES')
  async adminCategories() {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' } });
  }

  @Mutation(() => CategoryType)
  @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @RequirePermission('MANAGE_CATEGORIES')
  async createCategory(@Args('input') input: CreateCategoryInput) {
    const slug = await this.generateUniqueSlug(input.name);

    return this.prisma.category.create({
      data: { name: input.name, slug, icon: input.icon, parentId: input.parentId },
    });
  }

  @Mutation(() => CategoryType)
  @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @RequirePermission('MANAGE_CATEGORIES')
  async updateCategory(@Args('id', { type: () => ID }) id: string, @Args('input') input: UpdateCategoryInput) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Catégorie introuvable');

    if (input.parentId === id) {
      throw new ConflictException('Une catégorie ne peut pas être sa propre catégorie parente');
    }

    return this.prisma.category.update({
      where: { id },
      data: { name: input.name, icon: input.icon, parentId: input.parentId },
    });
  }

  // Pas de suppression en cascade : une catégorie utilisée par des produits ou
  // ayant des sous-catégories doit d'abord être vidée, pour éviter de casser
  // silencieusement des annonces existantes.
  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @RequirePermission('MANAGE_CATEGORIES')
  async deleteCategory(@Args('id', { type: () => ID }) id: string) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Catégorie introuvable');

    const [productCount, childrenCount] = await Promise.all([
      this.prisma.product.count({ where: { categoryId: id } }),
      this.prisma.category.count({ where: { parentId: id } }),
    ]);

    if (productCount > 0) {
      throw new ConflictException(
        `Impossible de supprimer : ${productCount} annonce(s) utilisent encore cette catégorie`,
      );
    }
    if (childrenCount > 0) {
      throw new ConflictException('Impossible de supprimer : cette catégorie a des sous-catégories');
    }

    await this.prisma.category.delete({ where: { id } });
    return true;
  }

  @ResolveField(() => Number)
  async productCount(@Parent() category: CategoryType) {
    return this.prisma.product.count({ where: { categoryId: category.id } });
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const existing = await this.prisma.category.findUnique({ where: { slug: base } });
    if (!existing) return base;

    // Collision : on suffixe avec un fragment aléatoire plutôt que d'échouer —
    // l'admin ne devrait pas avoir à jongler avec des contraintes d'unicité manuellement.
    return `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }
}
