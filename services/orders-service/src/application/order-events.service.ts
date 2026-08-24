import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentEvent } from '../infrastructure/events/payment-events.subscriber';

@Injectable()
export class OrderEventsService {
  private readonly logger = new Logger(OrderEventsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async handlePaymentEvent(event: PaymentEvent): Promise<void> {
    const order = await this.prisma.order.findUnique({ where: { id: event.orderId } });
    if (!order) {
      this.logger.warn(`Événement ${event.type} reçu pour une commande introuvable: ${event.orderId}`);
      return;
    }

    if (event.type === 'payment.succeeded') {
      await this.handleSucceeded(order, event);
    } else if (event.type === 'payment.refunded') {
      await this.handleRefunded(order, event);
    } else {
      await this.handleFailed(order, event);
    }
  }

  private async handleSucceeded(
    order: { id: string; status: string },
    event: PaymentEvent,
  ): Promise<void> {
    // Idempotence : si la commande a déjà avancé au-delà de PENDING (webhook
    // rejoué, ou double publication de l'événement), on ne revient pas en arrière.
    if (order.status !== 'PENDING') {
      this.logger.log(
        `Commande ${order.id} déjà en statut ${order.status}, événement payment.succeeded ignoré`,
      );
      return;
    }

    await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'CONFIRMED',
        paymentId: event.paymentId,
        confirmedAt: new Date(),
      },
    });
    this.logger.log(`Commande ${order.id} confirmée suite au paiement ${event.paymentId}`);
  }

  private async handleRefunded(order: { id: string; status: string }, event: PaymentEvent): Promise<void> {
    if (order.status === 'CANCELLED' || order.status === 'DISPUTED') {
      this.logger.log(`Commande ${order.id} déjà en statut ${order.status}, événement payment.refunded ignoré`);
      return;
    }

    // Une commande déjà livrée et remboursée après coup est un litige, pas une
    // simple annulation (le produit a bien été remis à l'acheteur) — sinon,
    // CANCELLED reflète correctement qu'elle ne sera plus honorée.
    const newStatus = order.status === 'DELIVERED' ? 'DISPUTED' : 'CANCELLED';

    await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: newStatus,
        cancelReason: event.failureReason ?? 'Paiement remboursé par un administrateur',
        ...(newStatus === 'CANCELLED' && { cancelledAt: new Date() }),
      },
    });
    this.logger.log(`Commande ${order.id} passée en ${newStatus} suite au remboursement du paiement ${event.paymentId}`);
  }

  private async handleFailed(order: { id: string; status: string }, event: PaymentEvent): Promise<void> {
    if (order.status !== 'PENDING') {
      this.logger.log(`Commande ${order.id} déjà en statut ${order.status}, événement payment.failed ignoré`);
      return;
    }

    // On ne passe PAS automatiquement la commande en CANCELLED : le client
    // doit pouvoir retenter le paiement (autre opérateur, nouveau essai...).
    // On se contente de tracer le paiement associé et de laisser la commande
    // en PENDING — TODO : notifier l'acheteur via notification-service pour
    // qu'il sache que son paiement a échoué et qu'il peut réessayer.
    await this.prisma.order.update({
      where: { id: order.id },
      data: { paymentId: event.paymentId },
    });
    this.logger.warn(`Paiement ${event.paymentId} échoué pour la commande ${order.id}, commande laissée en PENDING`);
  }
}
