import { NextRequest, NextResponse } from 'next/server';
import { GraphQLClient, gql } from 'graphql-request';
import { GATEWAY_URL_SERVER } from '../../../../lib/graphql/gateway-url';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_MAX_AGE_SECONDS } from '../../../../lib/auth/constants';

const REGISTER_MUTATION = gql`
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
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
      }
    }
  }
`;

// Route Handler = code SERVEUR (jamais envoyé au navigateur). Même logique que
// /api/auth/login : c'est le seul endroit qui manipule le refreshToken brut,
// pour le poser en cookie httpOnly.
//
// Pas besoin de préciser "role" dans l'input : RegisterInput le défaut à
// BUYER côté auth-service, ce qui correspond exactement à ce que web-buyer
// doit créer.
export async function POST(req: NextRequest) {
  const { email, phone, password, firstName, lastName } = await req.json();
  const client = new GraphQLClient(GATEWAY_URL_SERVER);

  try {
    const data: any = await client.request(REGISTER_MUTATION, {
      input: { email, phone, password, firstName, lastName },
    });
    const { accessToken, refreshToken, user } = data.register;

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
    const message = error?.response?.errors?.[0]?.message ?? 'Échec de la création du compte';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}