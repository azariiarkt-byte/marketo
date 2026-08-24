import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent, ResolveReference } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../../application/auth.service';
import { UserType } from './types/user.type';
import { StoreType } from './types/store.type';
import { RegisterInput, LoginInput, RefreshTokenInput } from './dto/auth.input';
import { AuthPayload } from './dto/auth-payload.type';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

@Resolver(() => UserType)
export class UserResolver {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  @Query(() => UserType, { nullable: true })
  async user(@Args('id', { type: () => ID }) id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  // Le profil de l'utilisateur connecté — dérivé du JWT, pas d'id en argument
  // (on ne peut pas demander "me" pour quelqu'un d'autre).
  @Query(() => UserType)
  @UseGuards(GqlAuthGuard)
  async me(@CurrentUser() currentUser: RequestUser) {
    return this.prisma.user.findUnique({ where: { id: currentUser.id } });
  }

  @Mutation(() => AuthPayload)
  async register(@Args('input') input: RegisterInput) {
    return this.authService.register(input);
  }

  @Mutation(() => AuthPayload)
  async login(@Args('input') input: LoginInput) {
    return this.authService.login(input);
  }

  // Échange un refresh token contre un nouveau couple access/refresh (rotation :
  // l'ancien refresh token est révoqué, un nouveau est émis à chaque appel).
  @Mutation(() => AuthPayload)
  async refreshAccessToken(@Args('input') input: RefreshTokenInput) {
    return this.authService.refreshAccessToken(input.refreshToken);
  }

  // Déconnecte l'appareil courant uniquement (les autres sessions restent actives)
  @Mutation(() => Boolean)
  async logout(@Args('input') input: RefreshTokenInput) {
    return this.authService.logout(input.refreshToken);
  }

  // Déconnecte TOUS les appareils de l'utilisateur connecté
  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard)
  async logoutAllDevices(@CurrentUser() currentUser: RequestUser) {
    await this.authService.revokeAllUserTokens(currentUser.id);
    return true;
  }

  // Champ virtuel : la boutique du vendeur (relation 1-1 User -> Store)
  @ResolveField(() => StoreType, { nullable: true })
  async store(@Parent() user: UserType) {
    return this.prisma.store.findUnique({ where: { userId: user.id } });
  }

  // Appelé par la gateway quand un autre service référence { __typename: "User", id }
  // (ex: Product.seller dans catalogue-service) et a besoin des champs complets.
  @ResolveReference()
  resolveReference(reference: { __typename: string; id: string }) {
    return this.prisma.user.findUnique({ where: { id: reference.id } });
  }
}
