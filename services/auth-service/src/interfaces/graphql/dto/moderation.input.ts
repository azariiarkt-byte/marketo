import { InputType, Field } from '@nestjs/graphql';
import { IsString, MinLength } from 'class-validator';

@InputType()
export class RejectStoreInput {
  @Field()
  @IsString()
  @MinLength(3)
  reason: string;
}

@InputType()
export class RejectDocumentInput {
  @Field()
  @IsString()
  @MinLength(3)
  reason: string;
}
