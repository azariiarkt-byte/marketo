import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { JwtModule } from '@nestjs/jwt';
import { join } from 'path';

import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma/prisma.service';
import { ProductResolver, CategoryResolver } from './interfaces/graphql/product.resolver';
import { AdminStatsResolver } from './interfaces/graphql/admin-stats.resolver';
import { AdminModerationResolver, ReportFieldsResolver } from './interfaces/graphql/admin-moderation.resolver';
import { AdminCategoryResolver } from './interfaces/graphql/admin-category.resolver';
import { ProductImageController } from './interfaces/rest/product-image.controller';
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
      introspection: true,
    }),
    // Même secret que auth-service : vérification JWT locale, sans appel réseau.
    JwtModule.register({ secret: process.env.JWT_SECRET }),
  ],
  controllers: [HealthController, ProductImageController],
  providers: [
    PrismaService,
    ProductResolver,
    CategoryResolver,
    AdminStatsResolver,
    AdminModerationResolver,
    ReportFieldsResolver,
    AdminCategoryResolver,
    CloudinaryProvider,
    CloudinaryService,
  ],
})
export class AppModule {}
