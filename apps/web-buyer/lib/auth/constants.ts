// Doit rester cohérent avec la durée du refresh token émise par auth-service
// (voir REFRESH_TOKEN_TTL_DAYS dans auth-service/src/application/auth.service.ts).
export const REFRESH_COOKIE_NAME = 'marketo_refresh_token';
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 jours
