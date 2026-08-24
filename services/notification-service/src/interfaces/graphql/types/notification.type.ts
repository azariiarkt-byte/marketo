import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';

export enum NotificationType {
  NEW_MESSAGE = 'NEW_MESSAGE',
  NEW_ORDER = 'NEW_ORDER',
  ORDER_STATUS_CHANGED = 'ORDER_STATUS_CHANGED',
  NEW_REVIEW = 'NEW_REVIEW',
  PRODUCT_REPORTED = 'PRODUCT_REPORTED',
  PAYMENT_RECEIVED = 'PAYMENT_RECEIVED',
  ACCOUNT_VERIFIED = 'ACCOUNT_VERIFIED',
  SYSTEM = 'SYSTEM',
}
registerEnumType(NotificationType, { name: 'NotificationType' });

@ObjectType('Notification')
export class NotificationObjectType {
  @Field(() => ID)
  id: string;

  @Field(() => NotificationType)
  type: NotificationType;

  @Field()
  title: string;

  @Field()
  body: string;

  @Field({ nullable: true })
  entityType?: string;

  @Field(() => ID, { nullable: true })
  entityId?: string;

  @Field({ nullable: true })
  readAt?: Date;

  @Field()
  createdAt: Date;
}
