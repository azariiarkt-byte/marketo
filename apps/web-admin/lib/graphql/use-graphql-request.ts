'use client';

import { useCallback } from 'react';
import { useAuth } from '../auth/auth-context';
import { graphqlRequest } from './client';

// Hook à utiliser dans n'importe quel composant pour appeler la gateway GraphQL
// avec gestion automatique du refresh — ex:
//   const request = useGraphQLRequest();
//   const data = await request(MY_QUERY, { id: '123' });
export function useGraphQLRequest() {
  const { accessToken, refreshAccessToken } = useAuth();

  return useCallback(
    <T = unknown>(query: string, variables?: Record<string, unknown>) =>
      graphqlRequest<T>(query, variables, accessToken, refreshAccessToken),
    [accessToken, refreshAccessToken],
  );
}
