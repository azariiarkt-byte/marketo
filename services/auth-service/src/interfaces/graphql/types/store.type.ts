import { ObjectType, Field, ID, Directive, Float } from '@nestjs/graphql';

@ObjectType('Store')
@Directive('@key(fields: "id")')
export class StoreType {
  @Field(() => ID)
  id: string;

  @Field()
  name: string;

  @Field()
  slug: string;

  @Field({ nullable: true })
  description?: string;

  @Field({ nullable: true })
  logoUrl?: string;

  @Field()
  verificationStatus: string; // UNVERIFIED | PENDING | VERIFIED | REJECTED

  @Field({ nullable: true })
  verificationNote?: string;

  @Field(() => Float)
  averageRating: number;

  @Field()
  totalReviews: number;

  @Field()
  createdAt: Date;
}
