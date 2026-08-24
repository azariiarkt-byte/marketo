// Chaque opérateur POST un format différent sur son callback. Ce parseur
// normalise ça en { providerReference, success } avant de le passer à
// PaymentService.handleProviderWebhook, qui lui reste agnostique du provider.

export interface ParsedWebhook {
  providerReference: string;
  success: boolean;
  notifToken?: string; // uniquement présent pour Orange Money
}

export function parseWebhookPayload(provider: string, body: any): ParsedWebhook {
  switch (provider.toUpperCase()) {
    case 'MVOLA':
      // Callback Mvola : { transactionStatus: "completed" | "failed", serverCorrelationId, ... }
      return {
        providerReference: body.serverCorrelationId,
        success: body.transactionStatus === 'completed',
      };

    case 'ORANGE_MONEY':
      // notif_url Orange Money : { status: "SUCCESS" | "FAILED", pay_token, order_id, txnid, notif_token }
      return {
        providerReference: body.pay_token,
        success: body.status === 'SUCCESS',
        notifToken: body.notif_token,
      };

    case 'AIRTEL_MONEY':
      // Callback Airtel : { transaction: { id, status: "TS" | "TF" } } — TS = Transaction Success
      return {
        providerReference: body.transaction?.id,
        success: body.transaction?.status === 'TS',
      };

    default:
      throw new Error(`Format de webhook inconnu pour le provider: ${provider}`);
  }
}
