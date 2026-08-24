export const PENDING_PRODUCTS_QUERY = /* GraphQL */ `
  query PendingProducts {
    adminPendingProducts {
      id
      title
      price
      currency
      stock
      createdAt
      images {
        url
      }
      category {
        name
      }
    }
  }
`;

export const APPROVE_PRODUCT_MUTATION = /* GraphQL */ `
  mutation ApproveProduct($id: ID!) {
    approveProduct(id: $id) {
      id
      status
    }
  }
`;

export const REJECT_PRODUCT_MUTATION = /* GraphQL */ `
  mutation RejectProduct($id: ID!, $input: RejectProductInput!) {
    rejectProduct(id: $id, input: $input) {
      id
      status
    }
  }
`;

export const REPORTS_QUERY = /* GraphQL */ `
  query Reports {
    adminReports {
      id
      reason
      details
      status
      createdAt
      product {
        id
        title
        images {
          url
        }
      }
      reportedBy {
        id
        firstName
        lastName
      }
    }
  }
`;

export const RESOLVE_REPORT_MUTATION = /* GraphQL */ `
  mutation ResolveReport($id: ID!, $alsoSuspendProduct: Boolean) {
    resolveReport(id: $id, alsoSuspendProduct: $alsoSuspendProduct) {
      id
      status
    }
  }
`;

export const DISMISS_REPORT_MUTATION = /* GraphQL */ `
  mutation DismissReport($id: ID!) {
    dismissReport(id: $id) {
      id
      status
    }
  }
`;

export const PENDING_STORES_QUERY = /* GraphQL */ `
  query PendingStores {
    adminPendingStores {
      id
      name
      slug
      verificationStatus
      createdAt
      owner {
        id
        firstName
        lastName
        email
        phone
      }
    }
  }
`;

export const VERIFY_STORE_MUTATION = /* GraphQL */ `
  mutation VerifyStore($id: ID!) {
    verifyStore(id: $id) {
      id
      verificationStatus
    }
  }
`;

export const REJECT_STORE_MUTATION = /* GraphQL */ `
  mutation RejectStore($id: ID!, $input: RejectStoreInput!) {
    rejectStore(id: $id, input: $input) {
      id
      verificationStatus
    }
  }
`;

export const PENDING_DOCUMENTS_QUERY = /* GraphQL */ `
  query PendingDocuments {
    adminPendingDocuments {
      id
      type
      fileUrl
      status
      createdAt
      owner {
        id
        firstName
        lastName
        email
      }
    }
  }
`;

export const APPROVE_DOCUMENT_MUTATION = /* GraphQL */ `
  mutation ApproveDocument($id: ID!) {
    approveVerificationDocument(id: $id) {
      id
      status
    }
  }
`;

export const REJECT_DOCUMENT_MUTATION = /* GraphQL */ `
  mutation RejectDocument($id: ID!, $input: RejectDocumentInput!) {
    rejectVerificationDocument(id: $id, input: $input) {
      id
      status
    }
  }
`;

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  CIN_RECTO: "Carte d'identité (recto)",
  CIN_VERSO: "Carte d'identité (verso)",
  SELFIE: 'Selfie avec la carte',
  PROOF_OF_ADDRESS: 'Justificatif de domicile',
};

export interface PendingDocument {
  id: string;
  type: string;
  fileUrl: string;
  status: string;
  createdAt: string;
  owner: { id: string; firstName: string; lastName: string; email: string };
}

const REPORT_REASON_LABELS: Record<string, string> = {
  COUNTERFEIT: 'Produit contrefait',
  MISLEADING_PRICE: 'Prix trompeur',
  INAPPROPRIATE: 'Contenu inapproprié',
  PROHIBITED_ITEM: 'Article interdit',
  OTHER: 'Autre',
};
export { REPORT_REASON_LABELS };

export interface PendingProduct {
  id: string;
  title: string;
  price: number;
  currency: string;
  stock: number;
  createdAt: string;
  images: { url: string }[];
  category: { name: string };
}

export interface Report {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  product: { id: string; title: string; images: { url: string }[] };
  reportedBy: { id: string; firstName: string; lastName: string };
}

export interface PendingStore {
  id: string;
  name: string;
  slug: string;
  verificationStatus: string;
  createdAt: string;
  owner: { id: string; firstName: string; lastName: string; email: string; phone: string };
}
