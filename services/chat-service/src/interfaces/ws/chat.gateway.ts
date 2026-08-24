import { Logger } from '@nestjs/common';
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';

interface JwtPayload {
  sub: string;
  role: string;
}

// Namespace dédié /chat : le client se connecte directement ici, PAS via la
// gateway GraphQL fédérée (Apollo Gateway open-source ne fédère pas bien les
// subscriptions — décision prise plus tôt dans le projet).
@WebSocketGateway({ namespace: '/chat', cors: { origin: '*' } })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(socket: Socket) {
    try {
      const token = this.extractToken(socket);
      const payload = this.jwtService.verify<JwtPayload>(token);
      socket.data.userId = payload.sub;

      // Room personnelle : reçoit les notifs qui ne dépendent pas d'avoir la
      // conversation ouverte (ex: badge "non lu" sur la liste des conversations).
      await socket.join(this.userRoom(payload.sub));
      this.logger.log(`Connecté: user ${payload.sub} (socket ${socket.id})`);
    } catch (error) {
      this.logger.warn(`Connexion refusée: ${error.message}`);
      socket.disconnect(true);
    }
  }

  handleDisconnect(socket: Socket) {
    this.logger.log(`Déconnecté: socket ${socket.id}`);
    // Rien à nettoyer manuellement : Socket.IO retire le socket de toutes ses rooms.
  }

  // Le client doit explicitement rejoindre la room d'une conversation pour
  // recevoir ses messages en direct (évite de tout broadcaster à tout le monde).
  @SubscribeMessage('conversation:join')
  async joinConversation(@ConnectedSocket() socket: Socket, @MessageBody() conversationId: string) {
    const userId = socket.data.userId as string;

    const participant = await this.prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });
    if (!participant) {
      socket.emit('error', { message: "Vous ne participez pas à cette conversation" });
      return;
    }

    await socket.join(this.conversationRoom(conversationId));
  }

  @SubscribeMessage('conversation:leave')
  leaveConversation(@ConnectedSocket() socket: Socket, @MessageBody() conversationId: string) {
    socket.leave(this.conversationRoom(conversationId));
  }

  // Appelé par ConversationResolver juste après avoir persisté le message en
  // base (pas directement par le client) — voir conversation.resolver.ts.
  broadcastNewMessage(conversationId: string, message: unknown, recipientIds: string[]) {
    this.server.to(this.conversationRoom(conversationId)).emit('message:new', message);

    // Notifie aussi les destinataires qui n'ont pas la conversation ouverte,
    // pour mettre à jour leur badge "non lu" dans la liste des conversations.
    for (const recipientId of recipientIds) {
      this.server.to(this.userRoom(recipientId)).emit('conversation:unread', { conversationId });
    }
  }

  // Appelé quand une nouvelle conversation démarre, pour notifier le destinataire
  // même s'il n'a encore jamais rejoint cette conversation (il ne peut pas
  // "join" une room dont il ne connaît pas encore l'id).
  notifyNewConversation(recipientId: string, conversation: unknown) {
    this.server.to(this.userRoom(recipientId)).emit('conversation:new', conversation);
  }

  private conversationRoom(id: string): string {
    return `conversation:${id}`;
  }

  private userRoom(id: string): string {
    return `user:${id}`;
  }

  private extractToken(socket: Socket): string {
    const authToken = socket.handshake.auth?.token as string | undefined;
    const headerToken = (socket.handshake.headers?.authorization as string | undefined)?.replace(
      'Bearer ',
      '',
    );
    const token = authToken ?? headerToken;
    if (!token) throw new Error('Token manquant');
    return token;
  }
}
