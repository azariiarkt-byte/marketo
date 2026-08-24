import { Injectable, Logger, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InitiatePaymentInput } from '../interfaces/graphql/dto/payment.input';
import { MobileMoneyFactory } from '../infrastructure/mobile-money/mobile-money.factory';
import { ParsedWebhook } from '../infrastructure/mobile-money/webhook-parser';
import { PaymentEventsPublisher } from '../infrastructure/events/payment-events.publisher';

const MOBILE_MONEY_PROVIDERS = ['ORANGE_MONEY', 'MVOLA', 'AIRTEL_MONEY'];

// Orange fournit un secret dédié (notif_token) pour authentifier ses webhooks.
// Mvola et Airtel n'ont pas d'équivalent documenté publiquement : pour ceux-là,
// on ne fait JAMAIS confiance au statut du payload — on revérifie via un appel
// serveur-à-serveur authentifié (provider.checkStatus).
const PROVIDERS_WITH_TOKEN_VERIFICATION = ['ORANGE_MONEY'];
const PROVIDERS_REQUIRING_RECONCILIATION = ['MVOLA', 'AIRTEL_MONEY'];

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mobileMoneyFactory: MobileMoneyFactory,
    private readonly eventsPublisher: PaymentEventsPublisher,
  ) {}

  async initiatePayment(buyerId: string, input: InitiatePaymentInput) {
    if (MOBILE_MONEY_PROVIDERS.includes(input.provider) && !input.payerPhone) {
      throw new BadRequestException('Le numéro du payeur est requis pour ce moyen de paiement');
    }
    if (input.provider === 'CARD') {
      // Pas d'intégration carte pour l'instant (pas de PSP branché) — on ne crée
      // même pas la ligne Payment pour éviter un enregistrement PENDING qui ne
      // pourra jamais aboutir.
      throw new BadRequestException("Le paiement par carte n'est pas encore disponible");
    }

    const payment = await this.prisma.payment.create({
      data: {
        orderId: input.orderId,
        buyerId,
        sellerId: input.sellerId,
        provider: input.provider,
        amount: input.amount,
        status: 'PENDING',
      },
    });

    if (input.provider === 'CASH_ON_DELIVERY') {
      // Pas d'appel opérateur : le paiement est confirmé plus tard, à la livraison
      // (voir orders-service — événement pas encore branché, voir TODO plus bas).
      return payment;
    }

    try {
      const provider = this.mobileMoneyFactory.getProvider(input.provider);
      const result = await provider.initiate({
        payerPhone: input.payerPhone!,
        amount: input.amount,
        reference: payment.id,
        description: `Commande ${input.orderId}`,
      });

      await this.prisma.transaction.create({
        data: {
          paymentId: payment.id,
          type: 'INITIATION',
          status: 'PROCESSING',
          rawPayload: result.raw as any,
        },
      });

      return this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'PROCESSING',
          providerReference: result.providerReference,
          checkoutUrl: result.checkoutUrl,
          notifToken: result.notifToken,
        },
      });
    } catch (error) {
      this.logger.error(`Échec initiation paiement ${payment.id} (${input.provider}): ${error.message}`);

      await this.prisma.transaction.create({
        data: {
          paymentId: payment.id,
          type: 'INITIATION',
          status: 'FAILED',
          rawPayload: { error: error.message } as any,
        },
      });

      return this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED', failureReason: error.message },
      });
    }
  }

  // Appelé par le controller REST qui reçoit le webhook de l'opérateur.
  // C'est le cœur de la vérification anti-usurpation : voir les commentaires
  // à chaque étape.
  async handleProviderWebhook(providerName: string, parsed: ParsedWebhook, rawPayload: unknown) {
    const payment = await this.prisma.payment.findFirst({
      where: { providerReference: parsed.providerReference },
    });

    if (!payment) {
      this.logger.warn(`Webhook reçu pour une référence inconnue: ${parsed.providerReference}`);
      return null;
    }

    // Idempotence : un opérateur peut renvoyer le même webhook plusieurs fois
    // (retries réseau). Si on a déjà tranché, on ne rejoue rien — on se contente
    // de tracer la tentative pour l'audit.
    if (payment.status === 'SUCCEEDED' || payment.status === 'FAILED') {
      this.logger.log(`Webhook ignoré (paiement ${payment.id} déjà en statut final ${payment.status})`);
      await this.prisma.transaction.create({
        data: {
          paymentId: payment.id,
          type: 'WEBHOOK_CALLBACK',
          status: payment.status,
          rawPayload: { ignored: true, reason: 'already_final', payload: rawPayload } as any,
        },
      });
      return payment;
    }

    let finalSuccess: boolean;
    let verificationPayload: unknown = rawPayload;

    if (PROVIDERS_WITH_TOKEN_VERIFICATION.includes(providerName)) {
      // Orange Money : le webhook doit renvoyer le même notif_token que celui
      // reçu à l'initiation. Sans ce secret partagé, on rejette — n'importe qui
      // pourrait sinon POST un faux "SUCCESS" sur cet endpoint public.
      if (!payment.notifToken || parsed.notifToken !== payment.notifToken) {
        this.logger.error(
          `Webhook Orange Money rejeté pour paiement ${payment.id} : notif_token invalide ou manquant`,
        );
        throw new ForbiddenException('Signature du webhook invalide');
      }
      finalSuccess = parsed.success;
    } else if (PROVIDERS_REQUIRING_RECONCILIATION.includes(providerName)) {
      // Mvola / Airtel : le webhook sert uniquement de DÉCLENCHEUR. On ignore
      // son champ "success" et on revérifie l'état réel via l'API opérateur,
      // avec le token OAuth du marchand — ça, personne ne peut le falsifier.
      const provider = this.mobileMoneyFactory.getProvider(providerName);
      if (!provider.checkStatus) {
        throw new Error(`checkStatus non implémenté pour ${providerName}`);
      }
      const reconciliation = await provider.checkStatus(parsed.providerReference);
      verificationPayload = { webhookPayload: rawPayload, reconciliation: reconciliation.raw };
      finalSuccess = reconciliation.status === 'SUCCEEDED';

      if (reconciliation.status === 'PENDING') {
        // L'opérateur dit encore "en attente" alors qu'on a reçu un webhook —
        // situation rare (webhook prématuré ou en retard). On ne tranche pas,
        // on attend le prochain webhook ou une reconciliation planifiée.
        this.logger.warn(`Réconciliation ${providerName} encore PENDING pour paiement ${payment.id}, on attend`);
        return payment;
      }
    } else {
      throw new BadRequestException(`Provider non géré pour les webhooks: ${providerName}`);
    }

    const updated = await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: finalSuccess ? 'SUCCEEDED' : 'FAILED',
        completedAt: new Date(),
        providerRawPayload: verificationPayload as any,
      },
    });

    await this.prisma.transaction.create({
      data: {
        paymentId: payment.id,
        type: 'WEBHOOK_CALLBACK',
        status: updated.status,
        rawPayload: verificationPayload as any,
      },
    });

    // orders-service n'a pas accès à cette base (bases séparées) : c'est cet
    // événement qui lui permet de passer la commande en CONFIRMED, sans appel
    // synchrone entre les deux services.
    const eventPayload = {
      paymentId: updated.id,
      orderId: updated.orderId,
      buyerId: updated.buyerId,
      sellerId: updated.sellerId,
      amount: Number(updated.amount),
      provider: updated.provider,
    };

    if (finalSuccess) {
      await this.eventsPublisher.publishSucceeded(eventPayload);
    } else {
      await this.eventsPublisher.publishFailed({
        ...eventPayload,
        failureReason: 'Paiement refusé ou échoué chez l’opérateur',
      });
    }

    return updated;
  }

  // Remboursement MANUEL, déclenché par un admin. Important à noter : ceci
  // marque le paiement comme remboursé dans NOTRE système et prévient
  // orders-service (pour annuler la commande) — ça ne déclenche PAS un vrai
  // reversement d'argent chez l'opérateur mobile money. Les API de
  // remboursement d'Orange/Mvola/Airtel nécessitent un flux propre à chaque
  // opérateur, pas documenté de façon fiable publiquement — le remboursement
  // réel reste une opération manuelle à faire côté opérateur/support, ce
  // mutation ne fait qu'enregistrer la décision et la propager dans nos services.
  async refundPayment(adminId: string, paymentId: string, reason: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) {
      throw new BadRequestException('Paiement introuvable');
    }
    if (payment.status !== 'SUCCEEDED') {
      throw new BadRequestException('Seul un paiement réussi peut être remboursé');
    }

    const updated = await this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: 'REFUNDED', refundReason: reason, refundedBy: adminId },
    });

    await this.prisma.transaction.create({
      data: {
        paymentId,
        type: 'REFUND',
        status: 'REFUNDED',
        rawPayload: { reason, refundedBy: adminId } as any,
      },
    });

    await this.eventsPublisher.publishRefunded({
      paymentId: updated.id,
      orderId: updated.orderId,
      buyerId: updated.buyerId,
      sellerId: updated.sellerId,
      amount: Number(updated.amount),
      provider: updated.provider,
      failureReason: reason,
    });

    return updated;
  }
}
