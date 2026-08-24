import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  const port = process.env.PORT || 3002;
  await app.listen(port);
  console.log(`🚀 catalogue-service prêt sur http://localhost:${port}`);
  console.log(`   Health check: http://localhost:${port}/health`);
}
bootstrap();
