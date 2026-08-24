import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent, ResolveReference } from '@nestjs/graphql';
import { UseGuards, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentService } from '../../application/payment.service';
import { PaymentType, OrderRef, UserRef, PaymentStatus, PaymentProvider } from './types/payment.type';
import { InitiatePaymentInput } from './dto/payment.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { PermissionsGuard } from '../../common/auth/permissions.guard';
import { RequirePermission } from '../../common/auth/require-permission.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

@Resolver(() => PaymentType)
export class PaymentResolver {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentService: PaymentService,
  ) {}

  @Query(() => PaymentType, { nullable: true })
  @UseGuards(GqlAuthGuard)
  async payment(@CurrentUser() user: RequestUser, @Args('id', { type: () => ID }) id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (payment && payment.buyerId !== user.id && payment.sellerId !== user.id) {
      throw new ForbiddenException('Ce paiement ne vous appartient pas');
    }
    return payment;
  }

  @Query(() => PaymentType, { nullable: true })
  @UseGuards(GqlAuthGuard)
  async paymentByOrder(@CurrentUser() user: RequestUser, @Args('orderId', { type: () => ID }) orderId: string) {
    const payment = await this.prisma.payment.findUnique({ where: { orderId } });
    if (payment && payment.buyerId !== user.id && payment.sellerId !== user.id) {
      throw new ForbiddenException('Ce paiement ne vous appartient pas');
    }
    return payment;
  }

  // Vue transactions pour le back-office : tous les paiements, filtrables par
  // statut/provider. Pas de pagination dédiée — même compromis que adminUsers.
  @Query(() => [PaymentType])
  @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @RequirePermission('MANAGE_PAYMENTS')
  async adminPayments(
    @Args('status', { type: () => PaymentStatus, nullable: true }) status?: PaymentStatus,
    @Args('provider', { type: () => PaymentProvider, nullable: true }) provider?: PaymentProvider,
  ) {
    return this.prisma.payment.findMany({
      where: { ...(status && { status }), ...(provider && { provider }) },
      orderBy: { initiatedAt: 'desc' },
      take: 100,
    });
  }

  @Mutation(() => PaymentType)
  @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('ADMIN')
  @RequirePermission('MANAGE_PAYMENTS')
  async refundPayment(
    @CurrentUser() admin: RequestUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('reason') reason: string,
  ) {
    return this.paymentService.refundPayment(admin.id, id, reason);
  }

  @Mutation(() => PaymentType)
  @UseGuards(GqlAuthGuard)
  async initiatePayment(@CurrentUser() user: RequestUser, @Args('input') input: InitiatePaymentInput) {
    return this.paymentService.initiatePayment(user.id, input);
  }

  @ResolveField(() => OrderRef)
  order(@Parent() payment: PaymentType & { orderId: string }) {
    return { id: payment.orderId };
  }

  @ResolveField(() => UserRef)
  buyer(@Parent() payment: PaymentType & { buyerId: string }) {
    return { id: payment.buyerId };
  }

  @ResolveField(() => UserRef)
  seller(@Parent() payment: PaymentType & { sellerId: string }) {
    return { id: payment.sellerId };
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: string }) {
    return this.prisma.payment.findUnique({ where: { id: reference.id } });
  }
}
