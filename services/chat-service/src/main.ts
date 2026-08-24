import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { RedisIoAdapter } from './infrastructure/redis-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  // Branche Socket.IO sur Redis pub/sub AVANT app.listen() — sinon les
  // événements broadcastés ne circuleraient qu'entre sockets connectés à
  // cette seule instance.
  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  const port = process.env.PORT || 3005;
  await app.listen(port);
  console.log(`🚀 chat-service prêt sur http://localhost:${port}`);
  console.log(`   Health check: http://localhost:${port}/health`);
  console.log(`   WebSocket (namespace /chat): ws://localhost:${port}/chat`);
}
bootstrap();
