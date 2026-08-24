import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent, ResolveReference } from '@nestjs/graphql';
import { UseGuards, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CheckoutService } from '../../application/checkout.service';
import { OrderType, OrderItemType } from './types/order.type';
import { UserRef, ProductRef, PaymentRef } from './types/external-refs.type';
import { CheckoutInput } from './dto/order.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

@Resolver(() => OrderType)
export class OrderResolver {
  constructor(
    private readonly prisma: PrismaService,
    private readonly checkoutService: CheckoutService,
  ) {}

  @Query(() => [OrderType])
  @UseGuards(GqlAuthGuard)
  async myOrders(@CurrentUser() user: RequestUser) {
    // Un vendeur voit ses ventes, un acheteur voit ses achats
    const where = user.role === 'SELLER' ? { sellerId: user.id } : { buyerId: user.id };
    return this.prisma.order.findMany({
      where,
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Query(() => OrderType, { nullable: true })
  @UseGuards(GqlAuthGuard)
  async order(@CurrentUser() user: RequestUser, @Args('id', { type: () => ID }) id: string) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: { items: true } });
    if (order && order.buyerId !== user.id && order.sellerId !== user.id) {
      throw new ForbiddenException("Cette commande ne vous appartient pas");
    }
    return order;
  }

  @Mutation(() => [OrderType])
  @UseGuards(GqlAuthGuard)
  async checkout(@CurrentUser() user: RequestUser, @Args('input') input: CheckoutInput) {
    return this.checkoutService.checkout(user.id, input);
  }

  @ResolveField(() => UserRef)
  buyer(@Parent() order: OrderType & { buyerId: string }) {
    return { id: order.buyerId };
  }

  @ResolveField(() => UserRef)
  seller(@Parent() order: OrderType & { sellerId: string }) {
    return { id: order.sellerId };
  }

  @ResolveField(() => PaymentRef, { nullable: true })
  payment(@Parent() order: OrderType & { paymentId?: string }) {
    return order.paymentId ? { id: order.paymentId } : null;
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: string }) {
    return this.prisma.order.findUnique({ where: { id: reference.id }, include: { items: true } });
  }
}

@Resolver(() => OrderItemType)
export class OrderItemResolver {
  @ResolveField(() => ProductRef)
  product(@Parent() item: OrderItemType & { productId: string }) {
    return { id: item.productId };
  }
}
