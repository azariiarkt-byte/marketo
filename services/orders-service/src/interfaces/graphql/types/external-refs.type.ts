import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

@ObjectType('User')
@Directive('@key(fields: "id")')
export class UserRef {
  @Field(() => ID)
  id: string;
}

@ObjectType('Product')
@Directive('@key(fields: "id")')
export class ProductRef {
  @Field(() => ID)
  id: string;
}

@ObjectType('Payment')
@Directive('@key(fields: "id")')
export class PaymentRef {
  @Field(() => ID)
  id: string;
}
