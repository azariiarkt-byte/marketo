/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Les images (produits, avatars, KYC...) sont maintenant stockées et
    // servies localement par auth-service (3001) et catalogue-service (3002)
    // au lieu de Cloudinary. Non utilisé tant qu'aucun composant next/image
    // n'est en place (le code actuel utilise de simples <img>), mais gardé
    // à jour pour le jour où ce sera le cas.
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost', port: '3001' },
      { protocol: 'http', hostname: 'localhost', port: '3002' },
    ],
  },
};

module.exports = nextConfig;
