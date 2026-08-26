import { ObjectType, Field, ID, Int, Directive, registerEnumType } from '@nestjs/graphql';

export enum MessageType {
  TEXT = 'TEXT',
  IMAGE = 'IMAGE',
  PRODUCT_LINK = 'PRODUCT_LINK',
  SYSTEM = 'SYSTEM',
}
registerEnumType(MessageType, { name: 'MessageType' });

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

@ObjectType('Message')
export class MessageObjectType {
  @Field(() => ID)
  id: string;

  @Field(() => UserRef)
  sender: UserRef;

  @Field(() => MessageType)
  type: MessageType;

  @Field({ nullable: true })
  content?: string;

  @Field({ nullable: true })
  imageUrl?: string; // URL de l'image (stockage local) si type = IMAGE

  @Field()
  createdAt: Date;
}

@ObjectType('ConversationParticipant')
export class ConversationParticipantType {
  @Field(() => UserRef)
  user: UserRef;

  @Field(() => Int)
  unreadCount: number;
}

@ObjectType('Conversation')
@Directive('@key(fields: "id")')
export class ConversationType {
  @Field(() => ID)
  id: string;

  @Field(() => ProductRef, { nullable: true })
  product?: ProductRef;

  @Field(() => [ConversationParticipantType])
  participants: ConversationParticipantType[];

  @Field(() => [MessageObjectType])
  messages: MessageObjectType[];

  @Field()
  lastMessageAt: Date;
}
