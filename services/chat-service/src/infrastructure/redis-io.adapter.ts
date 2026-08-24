import { IoAdapter } from '@nestjs/platform-socket.io';
import { INestApplicationContext } from '@nestjs/common';
import { ServerOptions } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';

// Sans cet adapter, chaque instance de chat-service aurait ses propres "rooms"
// Socket.IO en mémoire, isolées des autres. Si deux acheteurs connectés sur
// deux instances différentes discutent ensemble, l'un ne recevrait jamais les
// messages de l'autre. L'adapter Redis fait transiter tous les événements
// broadcastés (server.to(room).emit(...)) par Redis pub/sub, donc peu importe
// combien d'instances tournent, tout le monde reçoit tout.
export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor: ReturnType<typeof createAdapter>;

  constructor(app: INestApplicationContext) {
    super(app);
  }

  async connectToRedis(): Promise<void> {
    const pubClient = new Redis(process.env.REDIS_URL ?? 'redis://redis:6379');
    const subClient = pubClient.duplicate();
    this.adapterConstructor = createAdapter(pubClient, subClient);
  }

  createIOServer(port: number, options?: ServerOptions) {
    const server = super.createIOServer(port, options);
    server.adapter(this.adapterConstructor);
    return server;
  }
}
