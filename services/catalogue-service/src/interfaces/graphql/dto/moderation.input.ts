import { InputType, Field } from '@nestjs/graphql';
import { IsString, MinLength } from 'class-validator';

@InputType()
export class RejectProductInput {
  @Field()
  @IsString()
  @MinLength(3)
  reason: string;
}
