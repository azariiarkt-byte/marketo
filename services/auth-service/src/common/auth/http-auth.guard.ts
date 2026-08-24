import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtPayload, RequestUser } from './jwt-payload.interface';

// Identique à GqlAuthGuard, mais pour les endpoints REST (ex: upload d'images
// multipart, qui ne passe pas par le schéma GraphQL). Même secret partagé,
// même vérification stateless.
@Injectable()
export class HttpAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();

    const authHeader: string | undefined = req.headers?.authorization;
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
