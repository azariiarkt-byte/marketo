import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';

@ObjectType('Category')
@Directive('@key(fields: "id")')
export class CategoryType {
  @Field(() => ID)
  id: string;

  @Field()
  name: string;

  @Field()
  slug: string;

  @Field({ nullable: true })
  icon?: string;

  @Field(() => ID, { nullable: true })
  parentId?: string;

  @Field(() => Int)
  productCount: number;
}
