import { NextRequest, NextResponse } from 'next/server';
import { GraphQLClient, gql } from 'graphql-request';
import { GATEWAY_URL_SERVER } from '../../../../lib/graphql/gateway-url';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_MAX_AGE_SECONDS } from '../../../../lib/auth/constants';

const REFRESH_MUTATION = gql`
  mutation Refresh($input: RefreshTokenInput!) {
    refreshAccessToken(input: $input) {
      accessToken
      refreshToken
      user {
        id
        email
        firstName
        lastName
        role
        store {
          id
          name
          slug
        }
        adminPermissions
      }
    }
  }
`;

// Appelé au chargement de l'app (reconnexion silencieuse) et par le client
// GraphQL quand une requête reçoit un 401 (access token expiré, 15 min).
export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get(REFRESH_COOKIE_NAME)?.value;
  if (!refreshToken) {
    return NextResponse.json({ error: 'Non connecté' }, { status: 401 });
  }

  const client = new GraphQLClient(GATEWAY_URL_SERVER);
  try {
    const data: any = await client.request(REFRESH_MUTATION, { input: { refreshToken } });
    const { accessToken, refreshToken: newRefreshToken, user } = data.refreshAccessToken;

    // Rotation : le refresh token précédent est déjà révoqué côté auth-service
    // dès cet appel — on remplace le cookie par le nouveau, jamais réutilisable deux fois.
    const res = NextResponse.json({ accessToken, user });
    res.cookies.set(REFRESH_COOKIE_NAME, newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
    });
    return res;
  } catch {
    // Refresh token invalide, expiré, ou révoqué (ex: détection de réutilisation
    // côté serveur, voir auth.service.ts) : on efface le cookie, direction reconnexion.
    const res = NextResponse.json({ error: 'Session expirée' }, { status: 401 });
    res.cookies.delete(REFRESH_COOKIE_NAME);
    return res;
  }
}
