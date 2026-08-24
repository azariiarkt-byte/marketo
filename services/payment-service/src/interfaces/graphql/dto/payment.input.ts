import { InputType, Field, ID } from '@nestjs/graphql';
import { IsUUID, IsEnum } from 'class-validator';
import { PaymentProvider } from '../types/payment.type';

@InputType()
export class InitiatePaymentInput {
  @Field(() => ID)
  @IsUUID()
  orderId: string;

  @Field(() => ID)
  @IsUUID()
  sellerId: string;

  @Field()
  amount: number;

  @Field(() => PaymentProvider)
  @IsEnum(PaymentProvider)
  provider: PaymentProvider;

  // Numéro Mobile Money du payeur (pas nécessaire pour CARD/CASH_ON_DELIVERY)
  @Field({ nullable: true })
  payerPhone?: string;
}
