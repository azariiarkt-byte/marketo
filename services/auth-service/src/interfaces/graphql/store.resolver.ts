import { Resolver, Query, Mutation, Args, ID, ResolveReference, ResolveField, Parent } from '@nestjs/graphql';
import { UseGuards, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../../application/auth.service';
import { StoreType } from './types/store.type';
import { UserType } from './types/user.type';
import { CreateStoreInput } from './dto/store.input';
import { AuthPayload } from './dto/auth-payload.type';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

@Resolver(() => StoreType)
export class StoreResolver {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  @Query(() => StoreType, { nullable: true })
  async store(@Args('id', { type: () => ID }) id: string) {
    return this.prisma.store.findUnique({ where: { id } });
  }

  @Query(() => StoreType, { nullable: true })
  async storeBySlug(@Args('slug') slug: string) {
    return this.prisma.store.findUnique({ where: { slug } });
  }

  // Réservé aux SELLER : crée la boutique de l'utilisateur connecté, puis
  // réémet un token à jour (contenant désormais storeId) pour que le client
  // puisse immédiatement publier des annonces sans se reconnecter.
  @Mutation(() => AuthPayload)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles('SELLER')
  async createStore(@CurrentUser() currentUser: RequestUser, @Args('input') input: CreateStoreInput) {
    const existing = await this.prisma.store.findUnique({ where: { userId: currentUser.id } });
    if (existing) throw new ConflictException('Ce vendeur a déjà une boutique');

    const slug = input.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // retire les accents
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    await this.prisma.store.create({
      data: {
        userId: currentUser.id,
        name: input.name,
        slug: `${slug}-${currentUser.id.slice(0, 6)}`, // évite les collisions de slug
        description: input.description,
      },
    });

    return this.authService.reissueTokens(currentUser.id);
  }

  // Store et User vivent dans la même base (auth-service) : résolution directe,
  // pas besoin du mécanisme de référence fédérée (réservé aux entités d'un AUTRE service).
  @ResolveField(() => UserType)
  owner(@Parent() store: StoreType & { userId: string }) {
    return this.prisma.user.findUnique({ where: { id: store.userId } });
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: string }) {
    return this.prisma.store.findUnique({ where: { id: reference.id } });
  }
}
