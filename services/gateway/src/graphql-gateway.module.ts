// services/gateway/src/graphql-gateway.module.ts
//
// Fédération Apollo activée : les 6 microservices exposent maintenant leur
// sous-schéma GraphQL (federation 2, directives @key). La gateway les compose
// en un supergraph unique via introspection au démarrage.

import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { IntrospectAndCompose, RemoteGraphQLDataSource } from '@apollo/gateway';

// Sans ça, le header Authorization du client s'arrête à la gateway : chaque
// subgraph recevrait une requête "anonyme" et les guards JWT rejetteraient
// systématiquement. RemoteGraphQLDataSource.willSendRequest copie le header
// entrant vers CHAQUE appel de la gateway vers un subgraph.
class AuthForwardingDataSource extends RemoteGraphQLDataSource {
  willSendRequest({ request, context }: any) {
    const authHeader = context?.req?.headers?.authorization;
    if (authHeader) {
      request.http.headers.set('authorization', authHeader);
    }
  }
}

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      // Le CORS global est déjà géré par app.enableCors() dans main.ts,
      // pas la peine de le redéclarer ici (server.cors n'existe pas sur ce type).
      server: {
        // Rend req/res disponibles dans le "context" passé à willSendRequest ci-dessus
        context: ({ req }: any) => ({ req }),
      },
      gateway: {
        buildService({ url }) {
          return new AuthForwardingDataSource({ url });
        },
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
