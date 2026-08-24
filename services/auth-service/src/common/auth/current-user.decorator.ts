import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { RequestUser } from './jwt-payload.interface';

// Utilisation : sendMessage(@CurrentUser() user: RequestUser, @Args('input') input: ...)
// Ne fonctionne QUE derrière @UseGuards(GqlAuthGuard), qui peuple req.user.
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): RequestUser => {
  const req = GqlExecutionContext.create(context).getContext().req;
  return req.user;
});
