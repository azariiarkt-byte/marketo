import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { JwtService } from '@nestjs/jwt';
import { JwtPayload, RequestUser } from './jwt-payload.interface';

// Vérifie le JWT (même secret partagé que auth-service) et attache l'utilisateur
// décodé à la requête. Ne fait AUCUN appel réseau vers auth-service : la vérification
// est purement locale/stateless, comme il se doit dans une architecture microservices.
@Injectable()
export class GqlAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const gqlContext = GqlExecutionContext.create(context);
    const req = gqlContext.getContext().req;

    const authHeader: string | undefined = req?.headers?.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token manquant');
    }

    const token = authHeader.slice('Bearer '.length);

    try {
      const payload = this.jwtService.verify<JwtPayload>(token);
      const user: RequestUser = {
        id: payload.sub,
        role: payload.role,
        storeId: payload.storeId,
        permissions: payload.permissions,
      };
      req.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Token invalide ou expiré');
    }
  }
}
