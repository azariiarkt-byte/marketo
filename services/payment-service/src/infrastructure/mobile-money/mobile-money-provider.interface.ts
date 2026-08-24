export interface MobileMoneyInitiateParams {
  payerPhone: string; // format local, ex: 034 35 000 03 ou 0343500003 selon l'opérateur
  amount: number;
  reference: string; // notre paymentId, sert de référence unique côté opérateur
  description?: string;
}

export interface MobileMoneyInitiateResult {
  // Identifiant renvoyé par l'opérateur pour suivre la transaction
  // (serverCorrelationId chez Mvola, pay_token chez Orange, transaction.id chez Airtel).
  providerReference: string;

  // Uniquement pour Orange Money : l'utilisateur doit être redirigé vers cette page
  // pour saisir son code. Mvola/Airtel envoient un push USSD direct, pas d'URL.
  checkoutUrl?: string;

  // Uniquement pour Orange Money : secret à comparer avec celui reçu dans le
  // webhook, pour vérifier qu'il vient bien d'Orange (voir handleProviderWebhook).
  notifToken?: string;

  raw: unknown; // payload brut, pour l'historisation dans Transaction.rawPayload
}

export type MobileMoneyStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED';

export interface MobileMoneyStatusResult {
  status: MobileMoneyStatus;
  raw: unknown;
}

export interface MobileMoneyProvider {
  initiate(params: MobileMoneyInitiateParams): Promise<MobileMoneyInitiateResult>;

  // Optionnel : seuls Mvola et Airtel l'implémentent. Orange n'a pas d'API de
  // consultation de statut simple documentée publiquement — sa vérification
  // passe par le notif_token plutôt que par un rappel API (voir provider Orange).
  checkStatus?(providerReference: string): Promise<MobileMoneyStatusResult>;
}
