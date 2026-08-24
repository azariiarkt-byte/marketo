import { ObjectType, Field, ID, Float, Directive, registerEnumType } from '@nestjs/graphql';

export enum PaymentProvider {
  ORANGE_MONEY = 'ORANGE_MONEY',
  MVOLA = 'MVOLA',
  AIRTEL_MONEY = 'AIRTEL_MONEY',
  CARD = 'CARD',
  CASH_ON_DELIVERY = 'CASH_ON_DELIVERY',
}
registerEnumType(PaymentProvider, { name: 'PaymentProvider' });

export enum PaymentStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}
registerEnumType(PaymentStatus, { name: 'PaymentStatus' });

@ObjectType('Order')
@Directive('@key(fields: "id")')
export class OrderRef {
  @Field(() => ID)
  id: string;
}

@ObjectType('User')
@Directive('@key(fields: "id")')
export class UserRef {
  @Field(() => ID)
  id: string;
}

@ObjectType('Payment')
@Directive('@key(fields: "id")')
export class PaymentType {
  @Field(() => ID)
  id: string;

  @Field(() => OrderRef)
  order: OrderRef;

  @Field(() => UserRef)
  buyer: UserRef;

  @Field(() => UserRef)
  seller: UserRef;

  @Field(() => PaymentProvider)
  provider: PaymentProvider;

  @Field(() => PaymentStatus)
  status: PaymentStatus;

  @Field(() => Float)
  amount: number;

  @Field()
  currency: string;

  @Field({ nullable: true })
  providerReference?: string;

  @Field({ nullable: true })
  checkoutUrl?: string;

  @Field({ nullable: true })
  failureReason?: string;

  @Field()
  initiatedAt: Date;

  @Field({ nullable: true })
  completedAt?: Date;
}
