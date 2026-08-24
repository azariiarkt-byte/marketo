import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ROLES_KEY } from './roles.decorator';

// À utiliser APRÈS GqlAuthGuard (qui peuple req.user) : @UseGuards(GqlAuthGuard, RolesGuard)
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const req = GqlExecutionContext.create(context).getContext().req;
    const userRole = req.user?.role;

    if (!requiredRoles.includes(userRole)) {
      throw new ForbiddenException(`Rôle requis: ${requiredRoles.join(' ou ')}`);
    }
    return true;
  }
}
