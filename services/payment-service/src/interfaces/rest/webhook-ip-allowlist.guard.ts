import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';

// Défense EN PROFONDEUR, pas la protection principale (celle-ci vient de
// handleProviderWebhook : notif_token pour Orange, réconciliation API pour
// Mvola/Airtel). Cette allowlist est optionnelle et désactivée par défaut :
// les opérateurs ne publient pas toujours des plages IP stables, et une liste
// mal configurée bloquerait silencieusement de vrais webhooks. À activer une
// fois les IP confirmées avec le support technique de chaque opérateur.
@Injectable()
export class WebhookIpAllowlistGuard implements CanActivate {
  private readonly logger = new Logger(WebhookIpAllowlistGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const provider = (req.params?.provider ?? '').toUpperCase();

    const envVar = `${provider}_WEBHOOK_IPS`; // ex: MVOLA_WEBHOOK_IPS=1.2.3.4,5.6.7.8
    const allowlist = (process.env[envVar] ?? '')
      .split(',')
      .map((ip) => ip.trim())
      .filter(Boolean);

    if (allowlist.length === 0) {
      // Non configuré : on laisse passer (voir avertissement ci-dessus).
      return true;
    }

    const requestIp = this.extractIp(req);
    if (!allowlist.includes(requestIp)) {
      this.logger.warn(`Webhook ${provider} rejeté : IP ${requestIp} hors allowlist`);
      throw new ForbiddenException('IP non autorisée pour ce webhook');
    }
    return true;
  }

  private extractIp(req: any): string {
    // En prod, la requête passe généralement par un reverse proxy (nginx,
    // ingress...) : l'IP réelle est dans X-Forwarded-For, pas req.ip.
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip;
  }
}
