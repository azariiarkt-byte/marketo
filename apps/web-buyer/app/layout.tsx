import { AuthProvider } from '../lib/auth/auth-context';
import { CartProvider } from '../lib/cart/cart-context';
import './globals.css';

export const metadata = {
  title: 'Marketo — Espace acheteurs',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="font-sans bg-gray-50">
        <AuthProvider>
          <CartProvider>{children}</CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
