'use client';

import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { useAuth } from '../auth/auth-context';
import { useGraphQLRequest } from '../graphql/use-graphql-request';
import { MY_CART_QUERY, MyCartData } from '../graphql/queries/cart';

interface CartContextValue {
  itemCount: number;
  // À rappeler après tout addToCart/removeFromCart pour que le badge du header
  // (et toute autre page affichant le panier) reste synchronisé.
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue>({
  itemCount: 0,
  refreshCart: async () => {},
});

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const request = useGraphQLRequest();
  const [itemCount, setItemCount] = useState(0);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setItemCount(0);
      return;
    }
    try {
      const data = await request<MyCartData>(MY_CART_QUERY);
      const count = data.myCart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
      setItemCount(count);
    } catch {
      setItemCount(0);
    }
  }, [user, request]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  return <CartContext.Provider value={{ itemCount, refreshCart }}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  return useContext(CartContext);
}
