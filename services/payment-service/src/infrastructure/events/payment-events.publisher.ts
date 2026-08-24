import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

// Canal partagé entre payment-service (publisher) et orders-service (subscriber).
// Le nom est le même des deux côtés par convention — pas de registre central
// des canaux pour l'instant, juste ce commentaire à garder synchronisé.
export const PAYMENT_EVENTS_CHANNEL = 'marketo:payment-events';

export type PaymentEventType = 'payment.succeeded' | 'payment.failed' | 'payment.refunded';

export interface PaymentEvent {
  type: PaymentEventType;
  paymentId: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  amount: number;
  provider: string;
  failureReason?: string;
  occurredAt: string;
}

// Redis pub/sub est du "fire-and-forget" : si orders-service est down au moment
// de la publication, il ne recevra jamais cet événement (pas de rejeu automatique).
// Pour un MVP c'est un compromis acceptable — passer à une vraie queue (Bull,
// avec persistance et retries) est la prochaine étape si la fiabilité devient critique.
@Injectable()
export class PaymentEventsPublisher implements OnModuleDestroy {
  private readonly logger = new Logger(PaymentEventsPublisher.name);
  private readonly redis = new Redis(process.env.REDIS_URL ?? 'redis://redis:6379');

  async publishSucceeded(payload: Omit<PaymentEvent, 'type' | 'occurredAt'>): Promise<void> {
    await this.publish({ ...payload, type: 'payment.succeeded' });
  }

  async publishFailed(payload: Omit<PaymentEvent, 'type' | 'occurredAt'>): Promise<void> {
    await this.publish({ ...payload, type: 'payment.failed' });
  }

  async publishRefunded(payload: Omit<PaymentEvent, 'type' | 'occurredAt'>): Promise<void> {
    await this.publish({ ...payload, type: 'payment.refunded' });
  }

  private async publish(payload: Omit<PaymentEvent, 'occurredAt'>): Promise<void> {
    const event: PaymentEvent = { ...payload, occurredAt: new Date().toISOString() };
    try {
      await this.redis.publish(PAYMENT_EVENTS_CHANNEL, JSON.stringify(event));
      this.logger.log(`Événement publié: ${event.type} (paiement ${event.paymentId})`);
    } catch (error) {
      // On ne fait jamais échouer le traitement du webhook à cause d'un souci
      // de publication d'événement — le paiement reste correctement enregistré
      // en base, seule la notification à orders-service est perdue.
      this.logger.error(`Échec de publication de l'événement ${event.type}: ${error.message}`);
    }
  }

  onModuleDestroy() {
    this.redis.disconnect();
  }
}
