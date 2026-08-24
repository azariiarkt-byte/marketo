import { GraphQLClient, ClientError } from 'graphql-request';
import { GATEWAY_URL_CLIENT } from './gateway-url';

// Requête GraphQL directement depuis le NAVIGATEUR vers la gateway (pas besoin
// de passer par un Route Handler ici : l'access token est de toute façon déjà
// en mémoire côté client, contrairement au refreshToken qui lui reste protégé
// dans un cookie httpOnly — voir auth-context.tsx).
export async function graphqlRequest<T = unknown>(
  query: string,
  variables: Record<string, unknown> | undefined,
  accessToken: string | null,
  refreshAccessToken: () => Promise<string | null>,
): Promise<T> {
  const client = new GraphQLClient(GATEWAY_URL_CLIENT);

  const run = (token: string | null) =>
    client.request<T>(query, variables, token ? { Authorization: `Bearer ${token}` } : undefined);

  try {
    return await run(accessToken);
  } catch (error) {
    const isUnauthenticated =
      error instanceof ClientError &&
      (error.response.status === 401 ||
        error.response.errors?.some((e) => e.extensions?.code === 'UNAUTHENTICATED'));

    if (isUnauthenticated) {
      // Access token probablement expiré (15 min) : on rafraîchit UNE fois et on
      // rejoue la requête. Si ça échoue encore, l'erreur remonte telle quelle —
      // au composant appelant de rediriger vers la connexion si besoin.
      const newToken = await refreshAccessToken();
      if (newToken) {
        return run(newToken);
      }
    }
    throw error;
  }
}
