import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent, ResolveReference } from '@nestjs/graphql';
import { UseGuards, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConversationType, MessageObjectType, UserRef, ProductRef } from './types/conversation.type';
import { StartConversationInput, SendMessageInput } from './dto/chat.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';
import { ChatGateway } from '../ws/chat.gateway';

@Resolver(() => ConversationType)
export class ConversationResolver {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Query(() => [ConversationType])
  @UseGuards(GqlAuthGuard)
  async myConversations(@CurrentUser() user: RequestUser) {
    const participations = await this.prisma.conversationParticipant.findMany({
      where: { userId: user.id },
      include: {
        conversation: {
          include: {
            participants: true,
            messages: { orderBy: { createdAt: 'desc' }, take: 20 },
          },
        },
      },
      orderBy: { conversation: { lastMessageAt: 'desc' } },
    });
    return participations.map((p) => p.conversation);
  }

  @Query(() => ConversationType, { nullable: true })
  @UseGuards(GqlAuthGuard)
  async conversation(@CurrentUser() user: RequestUser, @Args('id', { type: () => ID }) id: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id },
      include: { participants: true, messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (conv && !conv.participants.some((p) => p.userId === user.id)) {
      throw new ForbiddenException("Vous ne participez pas à cette conversation");
    }
    return conv;
  }

  @Mutation(() => ConversationType)
  @UseGuards(GqlAuthGuard)
  async startConversation(@CurrentUser() user: RequestUser, @Args('input') input: StartConversationInput) {
    const conversation = await this.prisma.conversation.create({
      data: {
        productId: input.productId,
        participants: {
          create: [{ userId: user.id }, { userId: input.recipientId }],
        },
        messages: {
          create: [{ senderId: user.id, type: 'TEXT', content: input.firstMessage }],
        },
      },
      include: { participants: true, messages: true },
    });

    // Le destinataire ne peut pas encore "join" cette conversation (il n'en
    // connaît pas l'id) — on lui pousse directement l'événement sur sa room perso.
    this.chatGateway.notifyNewConversation(input.recipientId, conversation);

    return conversation;
  }

  // Crée le message en base PUIS le diffuse en direct via WebSocket (namespace
  // /chat, voir chat.gateway.ts) — la mutation GraphQL reste la source de
  // vérité écrite, le WebSocket ne fait que notifier les clients connectés.
  @Mutation(() => MessageObjectType)
  @UseGuards(GqlAuthGuard)
  async sendMessage(@CurrentUser() user: RequestUser, @Args('input') input: SendMessageInput) {
    const isParticipant = await this.prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId: input.conversationId, userId: user.id } },
    });
    if (!isParticipant) {
      throw new ForbiddenException("Vous ne participez pas à cette conversation");
    }

    const message = await this.prisma.message.create({
      data: {
        conversationId: input.conversationId,
        senderId: user.id,
        type: input.imageUrl ? 'IMAGE' : 'TEXT',
        content: input.content,
        imageUrl: input.imageUrl,
      },
    });

    await this.prisma.conversation.update({
      where: { id: input.conversationId },
      data: { lastMessageAt: new Date() },
    });

    const otherParticipants = await this.prisma.conversationParticipant.findMany({
      where: { conversationId: input.conversationId, userId: { not: user.id } },
    });

    await this.prisma.conversationParticipant.updateMany({
      where: { conversationId: input.conversationId, userId: { not: user.id } },
      data: { unreadCount: { increment: 1 } },
    });

    this.chatGateway.broadcastNewMessage(
      input.conversationId,
      message,
      otherParticipants.map((p) => p.userId),
    );

    return message;
  }

  @Mutation(() => ConversationType)
  @UseGuards(GqlAuthGuard)
  async markConversationAsRead(@CurrentUser() user: RequestUser, @Args('conversationId', { type: () => ID }) conversationId: string) {
    const participant = await this.prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId: user.id } },
    });
    if (!participant) {
      throw new ForbiddenException("Vous ne participez pas à cette conversation");
    }

    await this.prisma.conversationParticipant.update({
      where: { id: participant.id },
      data: { unreadCount: 0, lastReadAt: new Date() },
    });

    return this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: true, messages: { orderBy: { createdAt: 'asc' } } },
    });
  }

  @ResolveField(() => ProductRef, { nullable: true })
  product(@Parent() conversation: ConversationType & { productId?: string }) {
    return conversation.productId ? { id: conversation.productId } : null;
  }

  @ResolveField()
  participants(
    @Parent()
    conversation: Omit<ConversationType, 'participants'> & {
      participants: { userId: string; unreadCount: number }[];
    },
  ) {
    return conversation.participants.map((p) => ({
      user: { id: p.userId },
      unreadCount: p.unreadCount,
    }));
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: string }) {
    return this.prisma.conversation.findUnique({
      where: { id: reference.id },
      include: { participants: true, messages: true },
    });
  }
}

@Resolver(() => MessageObjectType)
export class MessageResolver {
  @ResolveField(() => UserRef)
  sender(@Parent() message: MessageObjectType & { senderId: string }) {
    return { id: message.senderId };
  }
}
