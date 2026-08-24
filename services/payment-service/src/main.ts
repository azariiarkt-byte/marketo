import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  const port = process.env.PORT || 3004;
  await app.listen(port);
  console.log(`🚀 payment-service prêt sur http://localhost:${port}`);
  console.log(`   Health check: http://localhost:${port}/health`);
}
bootstrap();
