import { ObjectType, Field } from '@nestjs/graphql';
import { UserType } from '../types/user.type';

@ObjectType()
export class AuthPayload {
  @Field()
  accessToken: string;

  @Field()
  refreshToken: string;

  @Field(() => UserType)
  user: UserType;
}
