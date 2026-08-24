import { InputType, Field } from '@nestjs/graphql';
import { UserRole, AccountStatus } from '../types/user.type';

@InputType()
export class UpdateUserRoleInput {
  @Field(() => UserRole)
  role: UserRole;
}

@InputType()
export class UpdateUserStatusInput {
  @Field(() => AccountStatus)
  status: AccountStatus;
}
