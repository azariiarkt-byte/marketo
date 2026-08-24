import { Injectable, ConflictException, UnauthorizedException, BadRequestException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterInput, LoginInput } from '../interfaces/graphql/dto/auth.input';

const REFRESH_TOKEN_TTL_DAYS = 30;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(input: RegisterInput) {
    // Un compte ADMIN ne se crée JAMAIS par auto-inscription — uniquement par
    // promotion via updateUserRole (déjà réservé aux admins) ou par le script
    // de seed pour le tout premier admin (voir prisma/seed.ts).
    if (input.role === 'ADMIN') {
      throw new BadRequestException('Impossible de créer un compte administrateur par inscription');
    }

    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: input.email }, { phone: input.phone }] },
    });
    if (existing) {
      throw new ConflictException('Un compte existe déjà avec cet email ou ce numéro');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: input.email,
        phone: input.phone,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        role: input.role,
      },
    });

    return this.issueTokens(user);
  }

  async login(input: LoginInput) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user) throw new UnauthorizedException('Identifiants invalides');

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Identifiants invalides');

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Ce compte est suspendu ou banni');
    }

    return this.issueTokens(user);
  }

  // Utilisé après createStore : le vendeur n'a pas encore de storeId dans son
  // premier token (créé au register, avant d'avoir une boutique) — on lui
  // réémet un token à jour une fois la boutique créée.
  async reissueTokens(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Utilisateur introuvable');
    return this.issueTokens(user);
  }

  // Rotation de refresh token : chaque utilisation invalide l'ancien et en émet
  // un nouveau. Si un token DÉJÀ révoqué est présenté, c'est le signe qu'il a
  // été volé et déjà utilisé par quelqu'un d'autre (ou par l'attaquant) —
  // dans ce cas on révoque TOUTE la session de l'utilisateur par précaution.
  async refreshAccessToken(rawRefreshToken: string) {
    const tokenHash = this.hashToken(rawRefreshToken);

    const existing = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!existing) {
      throw new UnauthorizedException('Refresh token invalide');
    }

    if (existing.revokedAt) {
      this.logger.warn(
        `Refresh token réutilisé après révocation pour l'utilisateur ${existing.userId} — révocation de toute la session par précaution`,
      );
      await this.revokeAllUserTokens(existing.userId);
      throw new UnauthorizedException(
        'Ce refresh token a déjà été utilisé — toutes vos sessions ont été déconnectées par sécurité, merci de vous reconnecter',
      );
    }

    if (existing.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expiré, merci de vous reconnecter');
    }

    const user = await this.prisma.user.findUnique({ where: { id: existing.userId } });
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Compte introuvable ou suspendu');
    }

    // Rotation : on révoque l'ancien avant d'en émettre un nouveau
    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(user);
  }

  // Déconnecte l'appareil courant (révoque uniquement le refresh token fourni)
  async logout(rawRefreshToken: string): Promise<boolean> {
    const tokenHash = this.hashToken(rawRefreshToken);
    const existing = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!existing || existing.revokedAt) return true; // déjà révoqué, idempotent

    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });
    return true;
  }

  // Déconnecte TOUS les appareils (ex: "se déconnecter partout", ou réponse à
  // une détection de vol de token — voir refreshAccessToken ci-dessus)
  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private hashToken(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  private async issueTokens(user: { id: string; role: string }) {
    let storeId: string | undefined;
    let permissions: string[] | undefined;

    if (user.role === 'SELLER') {
      const store = await this.prisma.store.findUnique({ where: { userId: user.id } });
      storeId = store?.id;
    }
    if (user.role === 'ADMIN') {
      const fullUser = await this.prisma.user.findUnique({ where: { id: user.id } });
      permissions = fullUser?.adminPermissions ?? [];
    }

    const accessToken = this.jwt.sign(
      { sub: user.id, role: user.role, storeId, permissions },
      { expiresIn: '15m' },
    );

    const refreshTokenRaw = crypto.randomBytes(40).toString('hex');
    const refreshTokenHash = this.hashToken(refreshTokenRaw);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
      },
    });

    const fullUser = await this.prisma.user.findUnique({ where: { id: user.id } });

    return {
      accessToken,
      refreshToken: refreshTokenRaw,
      user: fullUser,
    };
  }
}
