// Deux URLs différentes vers la même gateway, selon qui appelle :
// - Le NAVIGATEUR appelle depuis l'extérieur du réseau Docker -> localhost:4000
// - Le SERVEUR Next.js (route handlers) tourne DANS le réseau Docker -> gateway:4000
// Mélanger les deux ne fonctionne pas : "gateway" n'est résolvable que depuis
// l'intérieur du réseau docker-compose, jamais depuis le navigateur de l'utilisateur.
export const GATEWAY_URL_CLIENT =
  process.env.NEXT_PUBLIC_GRAPHQL_GATEWAY_URL ?? 'http://localhost:4000/graphql';

export const GATEWAY_URL_SERVER =
  process.env.GRAPHQL_GATEWAY_URL_INTERNAL ?? 'http://gateway:4000/graphql';
