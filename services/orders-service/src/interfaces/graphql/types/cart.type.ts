import { ObjectType, Field, ID, Float, Int } from '@nestjs/graphql';
import { ProductRef, UserRef } from './external-refs.type';

@ObjectType('CartItem')
export class CartItemType {
  @Field(() => ID)
  id: string;

  @Field(() => ProductRef)
  product: ProductRef;

  @Field(() => UserRef)
  seller: UserRef;

  @Field(() => Int)
  quantity: number;

  @Field(() => Float)
  unitPrice: number;
}

@ObjectType('Cart')
export class CartType {
  @Field(() => ID)
  id: string;

  @Field(() => [CartItemType])
  items: CartItemType[];
}
