import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsPhoneNumber, MinLength, IsEnum, IsString } from 'class-validator';
import { UserRole } from '../types/user.type';

@InputType()
export class RegisterInput {
  @Field()
  @IsEmail()
  email: string;

  @Field()
  @IsPhoneNumber() // format E.164, ex: +261341234567
  phone: string;

  @Field()
  @MinLength(8)
  password: string;

  @Field()
  firstName: string;

  @Field()
  lastName: string;

  @Field(() => UserRole, { defaultValue: UserRole.BUYER })
  @IsEnum(UserRole)
  role: UserRole;
}

@InputType()
export class LoginInput {
  @Field()
  @IsEmail()
  email: string;

  @Field()
  password: string;
}

@InputType()
export class RefreshTokenInput {
  @Field()
  @IsString()
  refreshToken: string;
}
