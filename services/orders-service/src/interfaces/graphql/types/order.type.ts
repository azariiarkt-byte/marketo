import { ObjectType, Field, ID, Float, Int, Directive, registerEnumType } from '@nestjs/graphql';
import { UserRef, ProductRef, PaymentRef } from './external-refs.type';

export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  IN_DELIVERY = 'IN_DELIVERY',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
  DISPUTED = 'DISPUTED',
}
registerEnumType(OrderStatus, { name: 'OrderStatus' });

@ObjectType('OrderItem')
export class OrderItemType {
  @Field(() => ID)
  id: string;

  @Field(() => ProductRef)
  product: ProductRef;

  @Field()
  productTitle: string;

  @Field({ nullable: true })
  productImageUrl?: string;

  @Field(() => Int)
  quantity: number;

  @Field(() => Float)
  unitPrice: number;

  @Field(() => Float)
  lineTotal: number;
}

@ObjectType('Order')
@Directive('@key(fields: "id")')
export class OrderType {
  @Field(() => ID)
  id: string;

  @Field()
  orderNumber: string;

  @Field(() => UserRef)
  buyer: UserRef;

  @Field(() => UserRef)
  seller: UserRef;

  @Field(() => OrderStatus)
  status: OrderStatus;

  @Field(() => [OrderItemType])
  items: OrderItemType[];

  @Field(() => Float)
  subtotal: number;

  @Field(() => Float)
  deliveryFee: number;

  @Field(() => Float)
  total: number;

  @Field()
  currency: string;

  @Field()
  deliveryAddress: string;

  @Field()
  deliveryCity: string;

  @Field({ nullable: true })
  paymentId?: string;

  @Field(() => PaymentRef, { nullable: true })
  payment?: PaymentRef;

  @Field()
  createdAt: Date;
}
