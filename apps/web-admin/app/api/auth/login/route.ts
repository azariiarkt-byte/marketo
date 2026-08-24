import { NextRequest, NextResponse } from 'next/server';
import { GraphQLClient, gql } from 'graphql-request';
import { GATEWAY_URL_SERVER } from '../../../../lib/graphql/gateway-url';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_MAX_AGE_SECONDS } from '../../../../lib/auth/constants';

const LOGIN_MUTATION = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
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

// Route Handler = code SERVEUR (jamais envoyé au navigateur). C'est le seul
// endroit qui manipule le refreshToken brut, pour le poser en cookie httpOnly.
export async function POST(req: NextRequest) {
  const { email, password } = await req.json();
  const client = new GraphQLClient(GATEWAY_URL_SERVER);

  try {
    const data: any = await client.request(LOGIN_MUTATION, { input: { email, password } });
    const { accessToken, refreshToken, user } = data.login;

    const res = NextResponse.json({ accessToken, user });
    res.cookies.set(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true, // inaccessible en JS côté client -> pas volable par une injection XSS
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
    });
    return res;
  } catch (error: any) {
    const message = error?.response?.errors?.[0]?.message ?? 'Échec de la connexion';
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
