import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { ProductType } from './product.type';
import { UserRef } from './external-refs.type';

export enum ReportReason {
  COUNTERFEIT = 'COUNTERFEIT',
  MISLEADING_PRICE = 'MISLEADING_PRICE',
  INAPPROPRIATE = 'INAPPROPRIATE',
  PROHIBITED_ITEM = 'PROHIBITED_ITEM',
  OTHER = 'OTHER',
}
registerEnumType(ReportReason, { name: 'ReportReason' });

export enum ReportStatus {
  OPEN = 'OPEN',
  REVIEWING = 'REVIEWING',
  RESOLVED = 'RESOLVED',
  DISMISSED = 'DISMISSED',
}
registerEnumType(ReportStatus, { name: 'ReportStatus' });

@ObjectType('Report')
export class ReportType {
  @Field(() => ID)
  id: string;

  @Field(() => ProductType)
  product: ProductType;

  @Field(() => UserRef)
  reportedBy: UserRef;

  @Field(() => ReportReason)
  reason: ReportReason;

  @Field({ nullable: true })
  details?: string;

  @Field(() => ReportStatus)
  status: ReportStatus;

  @Field()
  createdAt: Date;
}
