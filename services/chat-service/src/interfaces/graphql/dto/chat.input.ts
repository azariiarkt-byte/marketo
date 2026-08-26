import { InputType, Field, ID } from '@nestjs/graphql';
import { IsUUID, IsString } from 'class-validator';

@InputType()
export class StartConversationInput {
  @Field(() => ID)
  @IsUUID()
  recipientId: string;

  @Field(() => ID, { nullable: true })
  productId?: string;

  @Field()
  @IsString()
  firstMessage: string;
}

@InputType()
export class SendMessageInput {
  @Field(() => ID)
  @IsUUID()
  conversationId: string;

  @Field({ nullable: true })
  content?: string;

  @Field({ nullable: true })
  imageUrl?: string; // déjà uploadée (stockage local) côté client avant l'envoi
}
