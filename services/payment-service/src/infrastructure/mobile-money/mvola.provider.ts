import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { MobileMoneyTokenCache } from '../cache/mobile-money-token-cache';
import { MobileMoneyInitiateParams, MobileMoneyInitiateResult, MobileMoneyProvider } from './mobile-money-provider.interface';

const TOKEN_CACHE_KEY = 'mobile-money:mvola:access_token';

// Doc officielle Mvola (devapi.mvola.mg en sandbox, api.mvola.mg en prod) :
// OAuth2 client_credentials avec scope EXT_INT_MVOLA_SCOPE, puis
// POST /mvola/mm/transactions/type/merchantpay/1.0.0/ qui déclenche un push
// USSD direct sur le téléphone du payeur (pas de redirection web).
@Injectable()
export class MvolaProvider implements MobileMoneyProvider {
  constructor(private readonly tokenCache: MobileMoneyTokenCache) {}

  private async getAccessToken(): Promise<string> {
    const cached = await this.tokenCache.get(TOKEN_CACHE_KEY);
    if (cached) return cached;

    const basicAuth = Buffer.from(
      `${process.env.MVOLA_CONSUMER_KEY}:${process.env.MVOLA_CONSUMER_SECRET}`,
    ).toString('base64');

    const res = await fetch(`${process.env.MVOLA_BASE_URL}/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials&scope=EXT_INT_MVOLA_SCOPE',
    });

    if (!res.ok) {
      throw new ServiceUnavailableException('Impossible d’obtenir un token Mvola');
    }

    const data = (await res.json()) as { access_token: string; expires_in: number };
    await this.tokenCache.set(TOKEN_CACHE_KEY, data.access_token, data.expires_in - 60);
    return data.access_token;
  }

  async initiate(params: MobileMoneyInitiateParams): Promise<MobileMoneyInitiateResult> {
    const token = await this.getAccessToken();
    const correlationId = randomUUID();
    const merchantMsisdn = process.env.MVOLA_MERCHANT_MSISDN!;

    const res = await fetch(`${process.env.MVOLA_BASE_URL}/mvola/mm/transactions/type/merchantpay/1.0.0/`, {
      method: 'POST',
      headers: {
        Version: '1',
        'X-CorrelationID': correlationId,
        UserLanguage: 'FR',
        UserAccountIdentifier: `msisdn;${merchantMsisdn}`,
        partnerName: process.env.MVOLA_PARTNER_NAME ?? 'Marketo',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'X-Callback-URL': process.env.MVOLA_CALLBACK_URL ?? '',
      },
      body: JSON.stringify({
        amount: String(params.amount),
        currency: 'Ar',
        // 40 caractères max, sans caractères spéciaux d'après la doc Mvola
        descriptionText: (params.description ?? 'Paiement Marketo').slice(0, 40),
        requestDate: new Date().toISOString(),
        debitParty: [{ key: 'msisdn', value: params.payerPhone }],
        creditParty: [{ key: 'msisdn', value: merchantMsisdn }],
        metadata: [{ key: 'partnerName', value: process.env.MVOLA_PARTNER_NAME ?? 'Marketo' }],
      }),
    });

    if (!res.ok) {
      throw new ServiceUnavailableException("Échec de l'initiation du paiement Mvola");
    }

    // Réponse typique : { status: "pending", serverCorrelationId, notificationMethod: "callback" }
    const data = (await res.json()) as { serverCorrelationId: string; status: string };

    return {
      providerReference: data.serverCorrelationId,
      raw: data,
    };
  }

  // Appelé quand un webhook arrive : on ne fait JAMAIS confiance au statut inclus
  // dans le payload du webhook lui-même (rien ne prouve qu'il vient de Mvola) —
  // on revérifie l'état réel de la transaction via cet appel authentifié.
  async checkStatus(providerReference: string): Promise<{ status: 'PENDING' | 'SUCCEEDED' | 'FAILED'; raw: unknown }> {
    const token = await this.getAccessToken();
    const merchantMsisdn = process.env.MVOLA_MERCHANT_MSISDN!;

    const res = await fetch(
      `${process.env.MVOLA_BASE_URL}/mvola/mm/transactions/type/merchantpay/1.0.0/${providerReference}`,
      {
        headers: {
          Version: '1',
          'X-CorrelationID': randomUUID(),
          UserLanguage: 'FR',
          UserAccountIdentifier: `msisdn;${merchantMsisdn}`,
          partnerName: process.env.MVOLA_PARTNER_NAME ?? 'Marketo',
          Authorization: `Bearer ${token}`,
        },
      },
    );

    if (!res.ok) {
      throw new ServiceUnavailableException('Impossible de vérifier le statut de la transaction Mvola');
    }

    const data = (await res.json()) as { status: string };
    const status =
      data.status === 'completed' ? 'SUCCEEDED' : data.status === 'failed' ? 'FAILED' : 'PENDING';

    return { status, raw: data };
  }
}
