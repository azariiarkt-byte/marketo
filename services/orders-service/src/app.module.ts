import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { JwtModule } from '@nestjs/jwt';
import { join } from 'path';

import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma/prisma.service';
import { CheckoutService } from './application/checkout.service';
import { OrderEventsService } from './application/order-events.service';
import { PaymentEventsSubscriber } from './infrastructure/events/payment-events.subscriber';
import { CartResolver, CartItemResolver } from './interfaces/graphql/cart.resolver';
import { OrderResolver, OrderItemResolver } from './interfaces/graphql/order.resolver';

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
  providers: [
    PrismaService,
    CheckoutService,
    OrderEventsService,
    PaymentEventsSubscriber,
    CartResolver,
    CartItemResolver,
    OrderResolver,
    OrderItemResolver,
  ],
})
export class AppModule {}
