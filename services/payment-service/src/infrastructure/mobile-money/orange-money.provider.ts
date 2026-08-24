import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { MobileMoneyTokenCache } from '../cache/mobile-money-token-cache';
import { MobileMoneyInitiateParams, MobileMoneyInitiateResult, MobileMoneyProvider } from './mobile-money-provider.interface';

const TOKEN_CACHE_KEY = 'mobile-money:orange:access_token';

// Doc (portail développeur Orange) : OAuth2 client_credentials sur
// https://api.orange.com/oauth/v3/token, puis Web Payment sur
// https://api.orange.com/orange-money-webpay/{pays}/v1/webpayment.
// C'est un flux de REDIRECTION : le client va sur payment_url pour saisir
// son code Orange Money, contrairement à Mvola/Airtel qui poussent un USSD direct.
@Injectable()
export class OrangeMoneyProvider implements MobileMoneyProvider {
  constructor(private readonly tokenCache: MobileMoneyTokenCache) {}

  private async getAccessToken(): Promise<string> {
    const cached = await this.tokenCache.get(TOKEN_CACHE_KEY);
    if (cached) return cached;

    const basicAuth = Buffer.from(
      `${process.env.ORANGE_MONEY_CLIENT_ID}:${process.env.ORANGE_MONEY_CLIENT_SECRET}`,
    ).toString('base64');

    const res = await fetch(`${process.env.ORANGE_MONEY_BASE_URL}/oauth/v3/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });

    if (!res.ok) {
      throw new ServiceUnavailableException("Impossible d'obtenir un token Orange Money");
    }

    const data = (await res.json()) as { access_token: string; expires_in: number };
    // Marge de 60s pour éviter d'utiliser un token qui expire pile au moment de l'appel suivant
    await this.tokenCache.set(TOKEN_CACHE_KEY, data.access_token, data.expires_in - 60);
    return data.access_token;
  }

  async initiate(params: MobileMoneyInitiateParams): Promise<MobileMoneyInitiateResult> {
    const token = await this.getAccessToken();

    const res = await fetch(
      `${process.env.ORANGE_MONEY_BASE_URL}/orange-money-webpay/${process.env.ORANGE_MONEY_COUNTRY}/v1/webpayment`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          merchant_key: process.env.ORANGE_MONEY_MERCHANT_KEY,
          currency: 'OUV', // devise interne Orange Money (indépendante de MGA affiché au client)
          order_id: params.reference,
          amount: params.amount,
          return_url: process.env.ORANGE_MONEY_RETURN_URL,
          cancel_url: process.env.ORANGE_MONEY_CANCEL_URL,
          notif_url: process.env.ORANGE_MONEY_NOTIF_URL,
          lang: 'fr',
          reference: params.description ?? 'Marketo',
        }),
      },
    );

    if (!res.ok) {
      throw new ServiceUnavailableException("Échec de l'initiation du paiement Orange Money");
    }

    const data = (await res.json()) as { pay_token: string; payment_url: string; notif_token?: string };

    return {
      providerReference: data.pay_token,
      checkoutUrl: data.payment_url,
      notifToken: data.notif_token,
      raw: data,
    };
  }
}
