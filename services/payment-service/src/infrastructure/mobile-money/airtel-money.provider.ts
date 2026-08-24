import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { MobileMoneyTokenCache } from '../cache/mobile-money-token-cache';
import { MobileMoneyInitiateParams, MobileMoneyInitiateResult, MobileMoneyProvider } from './mobile-money-provider.interface';

const TOKEN_CACHE_KEY = 'mobile-money:airtel:access_token';

// Doc Airtel Africa OpenAPI : OAuth2 client_credentials sur /auth/oauth2/token,
// puis Collection API sur /merchant/v1/payments/ — push USSD direct comme Mvola.
@Injectable()
export class AirtelMoneyProvider implements MobileMoneyProvider {
  constructor(private readonly tokenCache: MobileMoneyTokenCache) {}

  private async getAccessToken(): Promise<string> {
    const cached = await this.tokenCache.get(TOKEN_CACHE_KEY);
    if (cached) return cached;

    const res = await fetch(`${process.env.AIRTEL_BASE_URL}/auth/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.AIRTEL_CLIENT_ID,
        client_secret: process.env.AIRTEL_CLIENT_SECRET,
        grant_type: 'client_credentials',
      }),
    });

    if (!res.ok) {
      throw new ServiceUnavailableException("Impossible d'obtenir un token Airtel Money");
    }

    const data = (await res.json()) as { access_token: string; expires_in: number };
    await this.tokenCache.set(TOKEN_CACHE_KEY, data.access_token, data.expires_in - 60);
    return data.access_token;
  }

  async initiate(params: MobileMoneyInitiateParams): Promise<MobileMoneyInitiateResult> {
    const token = await this.getAccessToken();
    const country = process.env.AIRTEL_COUNTRY ?? 'MG';
    const currency = process.env.AIRTEL_CURRENCY ?? 'MGA';

    const res = await fetch(`${process.env.AIRTEL_BASE_URL}/merchant/v1/payments/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-Country': country,
        'X-Currency': currency,
      },
      body: JSON.stringify({
        reference: params.description ?? 'Marketo',
        subscriber: { country, currency, msisdn: params.payerPhone },
        transaction: { amount: params.amount, country, currency, id: params.reference },
      }),
    });

    if (!res.ok) {
      throw new ServiceUnavailableException("Échec de l'initiation du paiement Airtel Money");
    }

    const data = (await res.json()) as { data: { transaction: { id: string; status: string } } };

    return {
      providerReference: data.data.transaction.id,
      raw: data,
    };
  }

  // Même principe que pour Mvola : on ne fait pas confiance au payload du
  // webhook, on revérifie via un appel authentifié à l'API Airtel.
  async checkStatus(providerReference: string): Promise<{ status: 'PENDING' | 'SUCCEEDED' | 'FAILED'; raw: unknown }> {
    const token = await this.getAccessToken();
    const country = process.env.AIRTEL_COUNTRY ?? 'MG';
    const currency = process.env.AIRTEL_CURRENCY ?? 'MGA';

    const res = await fetch(`${process.env.AIRTEL_BASE_URL}/standard/v1/payments/${providerReference}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Country': country,
        'X-Currency': currency,
      },
    });

    if (!res.ok) {
      throw new ServiceUnavailableException('Impossible de vérifier le statut de la transaction Airtel Money');
    }

    // Statuts Airtel typiques : "TS" (Transaction Success), "TF" (Transaction Failed), "TIP" (in progress)
    const data = (await res.json()) as { data: { transaction: { status: string } } };
    const rawStatus = data.data?.transaction?.status;
    const status = rawStatus === 'TS' ? 'SUCCEEDED' : rawStatus === 'TF' ? 'FAILED' : 'PENDING';

    return { status, raw: data };
  }
}
