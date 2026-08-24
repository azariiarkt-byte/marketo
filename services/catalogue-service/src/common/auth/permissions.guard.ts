import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { PERMISSIONS_KEY } from './require-permission.decorator';

// À utiliser APRÈS GqlAuthGuard et RolesGuard : @UseGuards(GqlAuthGuard, RolesGuard, PermissionsGuard)
// Les permissions viennent du JWT (voir jwt-payload.interface.ts) — aucun appel
// réseau vers auth-service, cohérent avec le reste de la vérification JWT stateless.
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = GqlExecutionContext.create(context).getContext().req;
    const granted: string[] = req.user?.permissions ?? [];

    const hasAll = required.every((p) => granted.includes(p));
    if (!hasAll) {
      throw new ForbiddenException(`Permission requise: ${required.join(', ')}`);
    }
    return true;
  }
}
