import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent, ResolveReference } from '@nestjs/graphql';
import { UseGuards, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProductType } from './types/product.type';
import { CategoryType } from './types/category.type';
import { UserRef, StoreRef } from './types/external-refs.type';
import { ProductFilterInput, PaginationInput, CreateProductInput, UpdateProductInput } from './dto/product.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

@Resolver(() => ProductType)
export class ProductResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => [ProductType])
  async products(
    @Args('filter', { nullable: true }) filter?: ProductFilterInput,
    @Args('pagination', { nullable: true }) pagination?: PaginationInput,
  ) {
    return this.prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        ...(filter?.search && { title: { contains: filter.search, mode: 'insensitive' } }),
        ...(filter?.categoryId && { categoryId: filter.categoryId }),
        ...(filter?.storeId && { storeId: filter.storeId }),
        ...(filter?.minPrice || filter?.maxPrice
          ? { price: { gte: filter?.minPrice, lte: filter?.maxPrice } }
          : {}),
      },
      include: { images: { orderBy: { position: 'asc' } }, category: true },
      take: pagination?.take ?? 20,
      skip: pagination?.skip ?? 0,
      orderBy: { createdAt: 'desc' },
    });
  }

  @Query(() => ProductType, { nullable: true })
  async product(@Args('id', { type: () => ID }) id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { images: { orderBy: { position: 'asc' } }, category: true },
    });
    if (product) {
      // Incrémente le compteur de vues sans bloquer la réponse
      this.prisma.product
        .update({ where: { id }, data: { viewsCount: { increment: 1 } } })
        .catch(() => undefined);
    }
    return product;
  }

  // La query publique "products" ne montre que le statut ACTIVE (voir plus haut) :
  // un vendeur a besoin de voir AUSSI ses annonces en attente de modération,
  // suspendues, etc. — d'où cette query séparée, réservée à son propre catalogue.
  @Query(() => [ProductType])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles('SELLER')
  async myProducts(@CurrentUser() currentUser: RequestUser, @Args('pagination', { nullable: true }) pagination?: PaginationInput) {
    if (!currentUser.storeId) return [];

    return this.prisma.product.findMany({
      where: { storeId: currentUser.storeId },
      include: { images: { orderBy: { position: 'asc' } }, category: true },
      take: pagination?.take ?? 50,
      skip: pagination?.skip ?? 0,
      orderBy: { createdAt: 'desc' },
    });
  }

  @Mutation(() => ProductType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles('SELLER')
  async createProduct(@CurrentUser() currentUser: RequestUser, @Args('input') input: CreateProductInput) {
    if (!currentUser.storeId) {
      throw new ForbiddenException('Vous devez créer votre boutique avant de publier une annonce');
    }

    return this.prisma.product.create({
      data: {
        title: input.title,
        description: input.description,
        price: input.price,
        stock: input.stock,
        categoryId: input.categoryId,
        sellerId: currentUser.id,
        storeId: currentUser.storeId,
        status: 'PENDING', // passe en modération avant publication (voir dashboard admin)
      },
      include: { images: true, category: true },
    });
  }

  @Mutation(() => ProductType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles('SELLER')
  async updateProduct(
    @CurrentUser() currentUser: RequestUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateProductInput,
  ) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Annonce introuvable');
    if (existing.sellerId !== currentUser.id) {
      throw new ForbiddenException("Cette annonce ne t'appartient pas");
    }

    // Modifier une annonce déjà publiée ou suspendue la renvoie en modération —
    // seule une annonce encore PENDING (jamais approuvée) reste en PENDING.
    // Évite qu'un vendeur modifie discrètement une annonce déjà validée par un admin.
    const shouldResetToPending = existing.status === 'ACTIVE' || existing.status === 'SUSPENDED';

    return this.prisma.product.update({
      where: { id },
      data: {
        ...input,
        ...(shouldResetToPending && { status: 'PENDING' }),
      },
      include: { images: { orderBy: { position: 'asc' } }, category: true },
    });
  }

  // Pas de suppression définitive : une annonce archivée disparaît du catalogue
  // mais reste consultable dans l'historique des commandes qui la référencent déjà.
  @Mutation(() => ProductType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles('SELLER')
  async archiveProduct(@CurrentUser() currentUser: RequestUser, @Args('id', { type: () => ID }) id: string) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Annonce introuvable');
    if (existing.sellerId !== currentUser.id) {
      throw new ForbiddenException("Cette annonce ne t'appartient pas");
    }

    return this.prisma.product.update({
      where: { id },
      data: { status: 'ARCHIVED' },
      include: { images: { orderBy: { position: 'asc' } }, category: true },
    });
  }

  @ResolveField(() => UserRef)
  seller(@Parent() product: ProductType & { sellerId: string }) {
    return { id: product.sellerId };
  }

  @ResolveField(() => StoreRef)
  store(@Parent() product: ProductType & { storeId: string }) {
    return { id: product.storeId };
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: string }) {
    return this.prisma.product.findUnique({
      where: { id: reference.id },
      include: { images: { orderBy: { position: 'asc' } }, category: true },
    });
  }
}

@Resolver(() => CategoryType)
export class CategoryResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => [CategoryType])
  async categories() {
    return this.prisma.category.findMany({ where: { parentId: null } });
  }

  @Query(() => CategoryType, { nullable: true })
  async category(@Args('id', { type: () => ID }) id: string) {
    return this.prisma.category.findUnique({ where: { id } });
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: string }) {
    return this.prisma.category.findUnique({ where: { id: reference.id } });
  }
}
