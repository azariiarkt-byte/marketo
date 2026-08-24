export const MY_VERIFICATION_DOCUMENTS_QUERY = /* GraphQL */ `
  query MyVerificationDocuments {
    myVerificationDocuments {
      id
      type
      fileUrl
      status
      rejectReason
      createdAt
    }
  }
`;

export interface VerificationDocument {
  id: string;
  type: 'CIN_RECTO' | 'CIN_VERSO' | 'SELFIE' | 'PROOF_OF_ADDRESS';
  fileUrl: string;
  status: string;
  rejectReason: string | null;
  createdAt: string;
}

export interface MyVerificationDocumentsData {
  myVerificationDocuments: VerificationDocument[];
}

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  CIN_RECTO: "Carte d'identité (recto)",
  CIN_VERSO: "Carte d'identité (verso)",
  SELFIE: 'Selfie avec ta carte',
  PROOF_OF_ADDRESS: "Justificatif de domicile",
};
