import { ObjectType, Field, ID, Float, Int, Directive, registerEnumType } from '@nestjs/graphql';
import { CategoryType } from './category.type';
import { ProductImageType } from './product-image.type';
import { UserRef, StoreRef } from './external-refs.type';

export enum ProductStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  SOLD_OUT = 'SOLD_OUT',
  ARCHIVED = 'ARCHIVED',
}
registerEnumType(ProductStatus, { name: 'ProductStatus' });

@ObjectType('Product')
@Directive('@key(fields: "id")')
export class ProductType {
  @Field(() => ID)
  id: string;

  @Field()
  title: string;

  @Field()
  description: string;

  @Field(() => Float)
  price: number;

  @Field(() => Float, { nullable: true })
  compareAtPrice?: number;

  @Field()
  currency: string;

  @Field(() => Int)
  stock: number;

  @Field(() => ProductStatus)
  status: ProductStatus;

  @Field({ nullable: true })
  moderationNote?: string;

  @Field(() => CategoryType)
  category: CategoryType;

  @Field(() => [ProductImageType])
  images: ProductImageType[];

  // Références fédérées : les champs complets (email, nom boutique...)
  // sont résolus par auth-service via la gateway, pas par catalogue-service.
  @Field(() => UserRef)
  seller: UserRef;

  @Field(() => StoreRef)
  store: StoreRef;

  @Field(() => Int)
  viewsCount: number;

  @Field()
  createdAt: Date;
}
