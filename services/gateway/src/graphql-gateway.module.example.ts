// services/gateway/src/graphql-gateway.module.example.ts
//
// Ce fichier n'est PAS branché dans app.module.ts pour l'instant, car
// aucun microservice n'expose encore de sous-schéma GraphQL (@apollo/subgraph).
// Une fois que ce sera fait (resolvers + directives @key sur les entités),
// renomme ce fichier en graphql-gateway.module.ts et importe-le dans app.module.ts
// à la place du module de health check minimal.

import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { IntrospectAndCompose } from '@apollo/gateway';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      // Le CORS global est déjà géré par app.enableCors() dans main.ts,
      // pas la peine de le redéclarer ici (server.cors n'existe pas sur ce type).
      gateway: {
        supergraphSdl: new IntrospectAndCompose({
          subgraphs: [
            { name: 'auth', url: process.env.AUTH_GRAPHQL_URL ?? 'http://auth-service:3001/graphql' },
            { name: 'catalogue', url: process.env.CATALOGUE_GRAPHQL_URL ?? 'http://catalogue-service:3002/graphql' },
            { name: 'orders', url: process.env.ORDERS_GRAPHQL_URL ?? 'http://orders-service:3003/graphql' },
            { name: 'payment', url: process.env.PAYMENT_GRAPHQL_URL ?? 'http://payment-service:3004/graphql' },
            { name: 'chat', url: process.env.CHAT_GRAPHQL_URL ?? 'http://chat-service:3005/graphql' },
            { name: 'notification', url: process.env.NOTIFICATION_GRAPHQL_URL ?? 'http://notification-service:3006/graphql' },
          ],
        }),
      },
    }),
  ],
})
export class GraphqlGatewayModule {}
