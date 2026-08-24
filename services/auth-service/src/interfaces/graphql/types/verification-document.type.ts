import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { UserType } from './user.type';

export enum VerificationDocumentType {
  CIN_RECTO = 'CIN_RECTO',
  CIN_VERSO = 'CIN_VERSO',
  SELFIE = 'SELFIE',
  PROOF_OF_ADDRESS = 'PROOF_OF_ADDRESS',
}
registerEnumType(VerificationDocumentType, { name: 'VerificationDocumentType' });

@ObjectType('VerificationDocument')
export class VerificationDocumentGqlType {
  @Field(() => ID)
  id: string;

  @Field(() => VerificationDocumentType)
  type: VerificationDocumentType;

  @Field()
  fileUrl: string;

  @Field()
  status: string; // UNVERIFIED | PENDING | VERIFIED | REJECTED

  @Field({ nullable: true })
  rejectReason?: string;

  @Field()
  createdAt: Date;

  @Field(() => UserType)
  owner: UserType;
}
