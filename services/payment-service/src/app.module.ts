import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { JwtModule } from '@nestjs/jwt';
import { join } from 'path';

import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma/prisma.service';
import { PaymentService } from './application/payment.service';
import { PaymentResolver } from './interfaces/graphql/payment.resolver';
import { PaymentWebhookController } from './interfaces/rest/payment-webhook.controller';
import { PaymentEventsPublisher } from './infrastructure/events/payment-events.publisher';
import { MobileMoneyTokenCache } from './infrastructure/cache/mobile-money-token-cache';
import { MobileMoneyFactory } from './infrastructure/mobile-money/mobile-money.factory';
import { OrangeMoneyProvider } from './infrastructure/mobile-money/orange-money.provider';
import { MvolaProvider } from './infrastructure/mobile-money/mvola.provider';
import { AirtelMoneyProvider } from './infrastructure/mobile-money/airtel-money.provider';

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
  controllers: [HealthController, PaymentWebhookController],
  providers: [
    PrismaService,
    PaymentService,
    PaymentResolver,
    PaymentEventsPublisher,
    MobileMoneyTokenCache,
    MobileMoneyFactory,
    OrangeMoneyProvider,
    MvolaProvider,
    AirtelMoneyProvider,
  ],
})
export class AppModule {}
