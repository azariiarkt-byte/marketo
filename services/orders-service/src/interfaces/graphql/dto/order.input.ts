import { InputType, Field, ID, Int, Float } from '@nestjs/graphql';
import { IsUUID, Min, IsString } from 'class-validator';

@InputType()
export class AddToCartInput {
  @Field(() => ID)
  @IsUUID()
  productId: string;

  @Field(() => ID)
  @IsUUID()
  sellerId: string;

  @Field(() => Float)
  unitPrice: number;

  @Field(() => Int, { defaultValue: 1 })
  @Min(1)
  quantity: number;
}

@InputType()
export class CheckoutInput {
  @Field()
  @IsString()
  deliveryAddress: string;

  @Field()
  @IsString()
  deliveryCity: string;

  @Field({ nullable: true })
  deliveryNotes?: string;
}
