import { Controller, Post, Param, Body, HttpCode, BadRequestException, UseGuards } from '@nestjs/common';
import { PaymentService } from '../../application/payment.service';
import { parseWebhookPayload } from '../../infrastructure/mobile-money/webhook-parser';
import { WebhookIpAllowlistGuard } from './webhook-ip-allowlist.guard';

// Un opérateur mobile money (Orange, Mvola, Airtel) ne parle pas GraphQL :
// il POST un webhook HTTP classique, dans un format qui lui est propre.
// D'où ce controller REST séparé, à côté du schéma GraphQL fédéré.
//
// Sécurité : la vraie vérification (notif_token pour Orange, réconciliation API
// pour Mvola/Airtel) vit dans PaymentService.handleProviderWebhook. Le guard IP
// ici n'est qu'une couche supplémentaire, désactivée tant qu'aucune allowlist
// n'est configurée (voir webhook-ip-allowlist.guard.ts).
@Controller('webhooks/payment')
@UseGuards(WebhookIpAllowlistGuard)
export class PaymentWebhookController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post(':provider')
  @HttpCode(200)
  async handleWebhook(@Param('provider') provider: string, @Body() payload: any) {
    const providerName = provider.toUpperCase();

    let parsed;
    try {
      parsed = parseWebhookPayload(providerName, payload);
    } catch (error) {
      throw new BadRequestException(error.message);
    }

    if (!parsed.providerReference) {
      throw new BadRequestException('Référence de transaction manquante dans le webhook');
    }

    await this.paymentService.handleProviderWebhook(providerName, parsed, payload);

    // Toujours répondre 200 même si le paiement est resté PENDING (réconciliation
    // en attente) : un code d'erreur ferait retenter l'opérateur inutilement.
    return { received: true };
  }
}
