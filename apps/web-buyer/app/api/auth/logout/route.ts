import { NextRequest, NextResponse } from 'next/server';
import { GraphQLClient, gql } from 'graphql-request';
import { GATEWAY_URL_SERVER } from '../../../../lib/graphql/gateway-url';
import { REFRESH_COOKIE_NAME } from '../../../../lib/auth/constants';

const LOGOUT_MUTATION = gql`
  mutation Logout($input: RefreshTokenInput!) {
    logout(input: $input)
  }
`;

export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get(REFRESH_COOKIE_NAME)?.value;

  const res = NextResponse.json({ success: true });
  res.cookies.delete(REFRESH_COOKIE_NAME);

  if (refreshToken) {
    const client = new GraphQLClient(GATEWAY_URL_SERVER);
    try {
      await client.request(LOGOUT_MUTATION, { input: { refreshToken } });
    } catch {
      // Le cookie local est effacé de toute façon : même si la révocation
      // serveur échoue (réseau...), l'utilisateur est déconnecté côté navigateur.
    }
  }
  return res;
}
