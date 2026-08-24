import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { JwtModule } from '@nestjs/jwt';
import { join } from 'path';

import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma/prisma.service';
import { AuthService } from './application/auth.service';
import { UserResolver } from './interfaces/graphql/user.resolver';
import { StoreResolver } from './interfaces/graphql/store.resolver';
import { AdminStatsResolver } from './interfaces/graphql/admin-stats.resolver';
import { AdminModerationResolver } from './interfaces/graphql/admin-moderation.resolver';
import { VerificationDocumentResolver } from './interfaces/graphql/verification-document.resolver';
import { AdminUserResolver } from './interfaces/graphql/admin-user.resolver';
import { VerificationDocumentController } from './interfaces/rest/verification-document.controller';
import { CloudinaryProvider } from './infrastructure/cloudinary/cloudinary.config';
import { CloudinaryService } from './infrastructure/cloudinary/cloudinary.service';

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
      introspection: true, // nécessaire pour que la gateway compose le supergraph
    }),
    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [HealthController, VerificationDocumentController],
  providers: [
    PrismaService,
    AuthService,
    UserResolver,
    StoreResolver,
    AdminStatsResolver,
    AdminModerationResolver,
    VerificationDocumentResolver,
    AdminUserResolver,
    CloudinaryProvider,
    CloudinaryService,
  ],
})
export class AppModule {}
