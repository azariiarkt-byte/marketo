'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { MessagesSquare } from 'lucide-react';
import { Header } from '../../components/Header';
import { useAuth } from '../../lib/auth/auth-context';
import { useGraphQLRequest } from '../../lib/graphql/use-graphql-request';
import { useChatSocket } from '../../lib/chat/use-chat-socket';
import { MY_CONVERSATIONS_QUERY, MyConversationsData, ConversationListItem } from '../../lib/chat/queries';

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  return sameDay
    ? date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export default function ConversationsPage() {
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();
  const { socket } = useChatSocket();

  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await request<MyConversationsData>(MY_CONVERSATIONS_QUERY);
      setConversations(data.myConversations);
      setError(null);
    } catch (err: any) {
      setError(err.message ?? 'Impossible de charger les conversations');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  // Une nouvelle conversation, ou un nouveau message dans une conversation déjà
  // fermée, doit rafraîchir la liste sans que l'utilisateur ait à recharger la page.
  useEffect(() => {
    if (!socket) return;
    const refresh = () => load();
    socket.on('conversation:new', refresh);
    socket.on('conversation:unread', refresh);
    return () => {
      socket.off('conversation:new', refresh);
      socket.off('conversation:unread', refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  if (authLoading || (user && loading && conversations.length === 0)) {
    return (
      <div className="min-h-screen">
        <Header searchValue="" onSearchChange={() => router.push('/')} />
        <p className="p-8 text-gray-500">Chargement…</p>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen">
      <Header searchValue="" onSearchChange={() => router.push('/')} />

      <main className="mx-auto max-w-2xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">Messages</h1>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {conversations.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gray-300 py-16 text-center">
            <MessagesSquare className="text-gray-300" size={40} />
            <p className="text-gray-500">Aucune conversation pour l'instant.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {conversations.map((conv) => {
              const other = conv.participants.find((p) => p.user.id !== user.id)?.user;
              const mine = conv.participants.find((p) => p.user.id === user.id);
              const lastMessage = conv.messages[conv.messages.length - 1];

              return (
                <Link
                  key={conv.id}
                  href={`/messages/${conv.id}`}
                  className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 hover:shadow-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-200 text-sm font-semibold text-gray-600">
                    {other?.firstName?.[0]}
                    {other?.lastName?.[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-gray-900">
                      {other ? `${other.firstName} ${other.lastName}` : 'Utilisateur'}
                    </p>
                    <p className="truncate text-sm text-gray-500">
                      {lastMessage?.type === 'IMAGE' ? '📷 Photo' : lastMessage?.content ?? '…'}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-xs text-gray-400">{formatTime(conv.lastMessageAt)}</span>
                    {mine && mine.unreadCount > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white">
                        {mine.unreadCount}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
