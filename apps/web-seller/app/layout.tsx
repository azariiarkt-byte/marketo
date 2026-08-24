import { AuthProvider } from '../lib/auth/auth-context';
import './globals.css';

export const metadata = {
  title: 'Marketo — Espace vendeur',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="font-sans bg-gray-50">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
