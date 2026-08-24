export const MY_CONVERSATIONS_QUERY = /* GraphQL */ `
  query MyConversations {
    myConversations {
      id
      lastMessageAt
      product {
        id
      }
      participants {
        user {
          id
          firstName
          lastName
        }
        unreadCount
      }
      messages {
        id
        content
        type
        createdAt
      }
    }
  }
`;

export const CONVERSATION_QUERY = /* GraphQL */ `
  query Conversation($id: ID!) {
    conversation(id: $id) {
      id
      participants {
        user {
          id
          firstName
          lastName
        }
        unreadCount
      }
      messages {
        id
        content
        imageUrl
        type
        createdAt
        sender {
          id
          firstName
          lastName
        }
      }
    }
  }
`;

export const SEND_MESSAGE_MUTATION = /* GraphQL */ `
  mutation SendMessage($input: SendMessageInput!) {
    sendMessage(input: $input) {
      id
    }
  }
`;

export const MARK_CONVERSATION_AS_READ_MUTATION = /* GraphQL */ `
  mutation MarkConversationAsRead($conversationId: ID!) {
    markConversationAsRead(conversationId: $conversationId) {
      id
    }
  }
`;

export interface ChatUser {
  id: string;
  firstName: string;
  lastName: string;
}

export interface ChatMessage {
  id: string;
  content: string | null;
  imageUrl?: string | null;
  type: string;
  createdAt: string;
  sender?: ChatUser;
}

export interface ConversationListItem {
  id: string;
  lastMessageAt: string;
  product: { id: string } | null;
  participants: { user: ChatUser; unreadCount: number }[];
  messages: ChatMessage[];
}

export interface MyConversationsData {
  myConversations: ConversationListItem[];
}

export interface ConversationDetail {
  id: string;
  participants: { user: ChatUser; unreadCount: number }[];
  messages: ChatMessage[];
}

export interface ConversationData {
  conversation: ConversationDetail | null;
}
