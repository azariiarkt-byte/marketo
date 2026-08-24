'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Send } from 'lucide-react';
import { Header } from '../../../components/Header';
import { useAuth } from '../../../lib/auth/auth-context';
import { useGraphQLRequest } from '../../../lib/graphql/use-graphql-request';
import { useChatSocket } from '../../../lib/chat/use-chat-socket';
import {
  CONVERSATION_QUERY,
  ConversationData,
  ChatMessage,
  SEND_MESSAGE_MUTATION,
  MARK_CONVERSATION_AS_READ_MUTATION,
} from '../../../lib/chat/queries';

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export default function ConversationThreadPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const request = useGraphQLRequest();
  const router = useRouter();
  const { socket, connected } = useChatSocket();

  const [data, setData] = useState<ConversationData | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    (async () => {
      setLoading(true);
      try {
        const result = await request<ConversationData>(CONVERSATION_QUERY, { id });
        setData(result);
        setMessages(result.conversation?.messages ?? []);
        setError(null);
        // Ouvrir la conversation la marque comme lue
        await request(MARK_CONVERSATION_AS_READ_MUTATION, { conversationId: id });
      } catch (err: any) {
        setError(err.message ?? 'Impossible de charger la conversation');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, id]);

  // Rejoint la room de la conversation pour recevoir les messages en direct
  // (voir chat.gateway.ts : sans "join" explicite, rien n'est reçu).
  useEffect(() => {
    if (!socket || !connected) return;
    socket.emit('conversation:join', id);

    function onNewMessage(message: ChatMessage) {
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
    }
    socket.on('message:new', onNewMessage);

    return () => {
      socket.emit('conversation:leave', id);
      socket.off('message:new', onNewMessage);
    };
  }, [socket, connected, id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    try {
      await request(SEND_MESSAGE_MUTATION, { input: { conversationId: id, content: draft } });
      setDraft(''); // le message apparaîtra via l'événement WebSocket, pas ici directement
    } catch (err: any) {
      setError(err.message ?? "Échec de l'envoi du message");
    } finally {
      setSending(false);
    }
  }

  if (authLoading || !user) return null;

  const other = data?.conversation?.participants.find((p) => p.user.id !== user.id)?.user;

  return (
    <div className="flex min-h-screen flex-col">
      <Header searchValue="" onSearchChange={() => router.push('/')} />

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 py-6">
        <div className="mb-4 flex items-center gap-3">
          <Link href="/messages" className="text-gray-400 hover:text-gray-600">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="font-semibold text-gray-900">
            {other ? `${other.firstName} ${other.lastName}` : 'Conversation'}
          </h1>
          {!connected && <span className="text-xs text-gray-400">(connexion en cours…)</span>}
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {loading ? (
          <p className="text-gray-500">Chargement…</p>
        ) : (
          <div className="flex-1 space-y-3 overflow-y-auto rounded-xl border border-gray-200 bg-white p-4">
            {messages.map((m) => {
              const isMine = m.sender?.id === user.id;
              return (
                <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                      isMine ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-900'
                    }`}
                  >
                    {m.type === 'IMAGE' && m.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.imageUrl} alt="" className="rounded-lg" />
                    ) : (
                      <p className="whitespace-pre-line">{m.content}</p>
                    )}
                    <p className={`mt-1 text-[10px] ${isMine ? 'text-white/70' : 'text-gray-400'}`}>
                      {formatTime(m.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}

        <form onSubmit={handleSend} className="mt-4 flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Écris ton message…"
            className="flex-1 rounded-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60"
            aria-label="Envoyer"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
