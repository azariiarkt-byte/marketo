import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { OrderEventsService } from '../../application/order-events.service';

// Doit être identique au canal utilisé par payment-service (voir le commentaire
// dans son payment-events.publisher.ts) — pas de registre central des canaux
// pour l'instant, juste cette convention de nommage à garder synchronisée.
const PAYMENT_EVENTS_CHANNEL = 'marketo:payment-events';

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

// ioredis impose une connexion DÉDIÉE pour le mode subscriber : un client une
// fois passé en mode "subscribe" ne peut plus servir à autre chose (GET/SET...).
// D'où ce client Redis séparé de celui éventuellement utilisé ailleurs dans le service.
@Injectable()
export class PaymentEventsSubscriber implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentEventsSubscriber.name);
  private readonly redis = new Redis(process.env.REDIS_URL ?? 'redis://redis:6379');

  constructor(private readonly orderEventsService: OrderEventsService) {}

  async onModuleInit() {
    await this.redis.subscribe(PAYMENT_EVENTS_CHANNEL);
    this.redis.on('message', (channel, message) => this.onMessage(channel, message));
    this.logger.log(`Abonné au canal ${PAYMENT_EVENTS_CHANNEL}`);
  }

  private async onMessage(channel: string, message: string) {
    if (channel !== PAYMENT_EVENTS_CHANNEL) return;

    let event: PaymentEvent;
    try {
      event = JSON.parse(message);
    } catch {
      this.logger.error(`Événement de paiement illisible (JSON invalide): ${message}`);
      return;
    }

    try {
      await this.orderEventsService.handlePaymentEvent(event);
    } catch (error) {
      // On loggue et on continue : Redis pub/sub ne rejoue pas les messages non
      // acquittés (contrairement à une queue), donc un throw ici ne ferait que
      // planter le processus sans bénéfice. Un événement perdu ici nécessitera
      // une réconciliation manuelle (ou future) — voir TODO plus bas.
      this.logger.error(
        `Échec de traitement de l'événement ${event.type} (paiement ${event.paymentId}): ${error.message}`,
      );
    }
  }

  onModuleDestroy() {
    this.redis.disconnect();
  }
}

// TODO (fiabilité) : Redis pub/sub est "fire-and-forget" — si orders-service est
// down au moment de la publication, l'événement est perdu définitivement. Pour
// un besoin de fiabilité plus fort, remplacer par une queue persistante (Bull
// sur Redis, ou un vrai broker comme RabbitMQ/Kafka) avec accusés de réception.
