import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CartType, CartItemType } from './types/cart.type';
import { ProductRef, UserRef } from './types/external-refs.type';
import { AddToCartInput } from './dto/order.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

@Resolver(() => CartType)
export class CartResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => CartType, { nullable: true })
  @UseGuards(GqlAuthGuard)
  async myCart(@CurrentUser() user: RequestUser) {
    return this.prisma.cart.upsert({
      where: { buyerId: user.id },
      update: {},
      create: { buyerId: user.id },
      include: { items: true },
    });
  }

  @Mutation(() => CartType)
  @UseGuards(GqlAuthGuard)
  async addToCart(@CurrentUser() user: RequestUser, @Args('input') input: AddToCartInput) {
    const cart = await this.prisma.cart.upsert({
      where: { buyerId: user.id },
      update: {},
      create: { buyerId: user.id },
    });

    await this.prisma.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId: input.productId } },
      update: { quantity: { increment: input.quantity } },
      create: {
        cartId: cart.id,
        productId: input.productId,
        sellerId: input.sellerId,
        unitPrice: input.unitPrice,
        quantity: input.quantity,
      },
    });

    return this.prisma.cart.findUnique({ where: { id: cart.id }, include: { items: true } });
  }

  @Mutation(() => CartType)
  @UseGuards(GqlAuthGuard)
  async removeFromCart(@CurrentUser() user: RequestUser, @Args('cartItemId', { type: () => ID }) cartItemId: string) {
    // On vérifie que l'item appartient bien au panier de l'utilisateur connecté
    const item = await this.prisma.cartItem.findUnique({
      where: { id: cartItemId },
      include: { cart: true },
    });
    if (!item || item.cart.buyerId !== user.id) {
      throw new Error('Item introuvable dans votre panier');
    }

    await this.prisma.cartItem.delete({ where: { id: cartItemId } });
    return this.prisma.cart.findUnique({ where: { id: item.cartId }, include: { items: true } });
  }
}

@Resolver(() => CartItemType)
export class CartItemResolver {
  @ResolveField(() => ProductRef)
  product(@Parent() item: CartItemType & { productId: string }) {
    return { id: item.productId };
  }

  @ResolveField(() => UserRef)
  seller(@Parent() item: CartItemType & { sellerId: string }) {
    return { id: item.sellerId };
  }
}
