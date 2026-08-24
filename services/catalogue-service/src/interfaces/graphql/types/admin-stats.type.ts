import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType()
export class ProductStatsType {
  @Field(() => Int)
  totalProducts: number;

  @Field(() => Int)
  activeProducts: number;

  @Field(() => Int)
  pendingProducts: number;

  @Field(() => Int)
  reportedProducts: number;

  @Field(() => Int)
  totalCategories: number;
}
