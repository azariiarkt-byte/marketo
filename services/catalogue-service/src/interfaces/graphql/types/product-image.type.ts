import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType('ProductImage')
export class ProductImageType {
  @Field(() => ID)
  id: string;

  @Field()
  url: string; // URL Cloudinary optimisée, prête à afficher

  @Field(() => Int, { nullable: true })
  width?: number;

  @Field(() => Int, { nullable: true })
  height?: number;

  @Field(() => Int)
  position: number;
}
