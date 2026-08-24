'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '../auth/auth-context';

const CHAT_SERVICE_URL = process.env.NEXT_PUBLIC_CHAT_SERVICE_URL ?? 'http://localhost:3005';

// Connexion WebSocket DIRECTE à chat-service (namespace /chat), pas via la
// gateway GraphQL fédérée — décision prise côté backend car Apollo Gateway
// (open-source) ne fédère pas bien les subscriptions. Le token est vérifié
// une fois à la connexion (handleConnection dans chat.gateway.ts), pas à
// chaque message — si l'access token expire pendant que le socket est ouvert,
// la connexion reste valide jusqu'à la prochaine reconnexion.
export function useChatSocket() {
  const { accessToken } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnected(false);
      return;
    }

    const socket = io(`${CHAT_SERVICE_URL}/chat`, {
      auth: { token: accessToken },
      transports: ['websocket'],
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socketRef.current = socket;

    return () => {
      socket.disconnect();
    };
  }, [accessToken]);

  return { socket: socketRef.current, connected };
}
