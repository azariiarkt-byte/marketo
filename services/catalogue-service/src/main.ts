import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors();

  // Sert les fichiers uploadés localement (photos produit) sous /uploads/*
  // — remplace les URLs Cloudinary d'avant. UPLOAD_DIR pointe vers le volume
  // Docker nommé "catalogue_uploads" (voir docker-compose.yml) pour que les
  // fichiers survivent aux redémarrages du conteneur.
  app.useStaticAssets(process.env.UPLOAD_DIR ?? join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
  });

  const port = process.env.PORT || 3002;
  await app.listen(port);
  console.log(`🚀 catalogue-service prêt sur http://localhost:${port}`);
  console.log(`   Health check: http://localhost:${port}/health`);
}
bootstrap();
