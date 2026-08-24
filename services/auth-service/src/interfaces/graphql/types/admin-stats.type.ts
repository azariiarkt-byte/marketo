import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType()
export class UserStatsType {
  @Field(() => Int)
  totalUsers: number;

  @Field(() => Int)
  totalBuyers: number;

  @Field(() => Int)
  totalSellers: number;

  @Field(() => Int)
  verifiedStores: number;

  @Field(() => Int)
  pendingStoreVerifications: number;
}
