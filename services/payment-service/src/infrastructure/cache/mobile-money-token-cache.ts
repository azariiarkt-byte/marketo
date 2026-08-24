import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

// Les 3 opérateurs délivrent des access tokens OAuth2 valables 30-60 min.
// Sans cache, on redemanderait un token à CHAQUE paiement — inutile et plus
// lent. Redis est partagé entre toutes les instances de payment-service
// (contrairement à un cache en mémoire), donc safe si le service tourne
// en plusieurs replicas.
@Injectable()
export class MobileMoneyTokenCache implements OnModuleDestroy {
  private readonly client = new Redis(process.env.REDIS_URL ?? 'redis://redis:6379');

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.client.set(key, value, 'EX', Math.max(ttlSeconds, 30));
  }

  onModuleDestroy() {
    this.client.disconnect();
  }
}
