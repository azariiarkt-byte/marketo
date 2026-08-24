import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { JwtModule } from '@nestjs/jwt';
import { join } from 'path';

import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma/prisma.service';
import { ConversationResolver, MessageResolver } from './interfaces/graphql/conversation.resolver';
import { ChatGateway } from './interfaces/ws/chat.gateway';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: {
        federation: 2,
        path: join(process.cwd(), 'src/schema.gql'),
      },
      sortSchema: true,
      playground: false,
      introspection: true,
    }),
    JwtModule.register({ secret: process.env.JWT_SECRET }),
  ],
  controllers: [HealthController],
  providers: [PrismaService, ConversationResolver, MessageResolver, ChatGateway],
})
export class AppModule {}
