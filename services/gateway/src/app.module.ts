import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { GraphqlGatewayModule } from './graphql-gateway.module';

@Module({
  imports: [GraphqlGatewayModule],
  controllers: [HealthController],
})
export class AppModule {}
