import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { Directive } from '@nestjs/graphql';
import { AdminPermission } from './admin-permission.type';

export enum UserRole {
  BUYER = 'BUYER',
  SELLER = 'SELLER',
  ADMIN = 'ADMIN',
}
registerEnumType(UserRole, { name: 'UserRole' });

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  BANNED = 'BANNED',
}
registerEnumType(AccountStatus, { name: 'AccountStatus' });

// @key(fields: "id") : rend ce type "entité" pour la fédération Apollo.
// Les autres services (catalogue, orders, chat...) peuvent le référencer
// par id sans en connaître les champs — la gateway ira les chercher ici.
@ObjectType('User')
@Directive('@key(fields: "id")')
export class UserType {
  @Field(() => ID)
  id: string;

  @Field()
  email: string;

  @Field()
  phone: string;

  @Field()
  firstName: string;

  @Field()
  lastName: string;

  @Field(() => UserRole)
  role: UserRole;

  @Field(() => AccountStatus)
  status: AccountStatus;

  @Field(() => [AdminPermission])
  adminPermissions: AdminPermission[];

  @Field({ nullable: true })
  avatarUrl?: string;

  @Field()
  createdAt: Date;
}
