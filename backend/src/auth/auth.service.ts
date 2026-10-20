import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { tokenHash, AuthRequest } from '../common/http';
import { hashPassword, verifyPassword } from './password';
import { LoginDto, RegisterDto } from './auth.dto';
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/v1',
  maxAge: 14 * 86400000,
});
@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}
  async register(dto: RegisterDto, res: Response) {
    if (await this.prisma.user.findUnique({ where: { email: dto.email } }))
      throw new ConflictException('Không thể đăng ký với email này.');
    const passwordHash = await hashPassword(dto.password);
    const user = await this.prisma.user.create({
      data: { email: dto.email, displayName: dto.displayName, passwordHash },
    });
    return this.session(user.id, res);
  }
  async login(dto: LoginDto, res: Response) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    const verification = await verifyPassword(
      dto.password,
      user?.passwordHash ?? null,
    );
    if (!user || !verification.valid)
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng.');
    if (verification.needsRehash)
      await this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(dto.password) },
      });
    return this.session(user.id, res);
  }
  private async session(userId: string, res: Response) {
    const token = randomBytes(32).toString('hex');
    const csrfToken = randomBytes(32).toString('hex');
    await this.prisma.session.deleteMany({
      where: { userId, expiresAt: { lt: new Date() } },
    });
    await this.prisma.session.create({
      data: {
        userId,
        tokenHash: tokenHash(token),
        csrfToken,
        expiresAt: new Date(Date.now() + 14 * 86400000),
      },
    });
    res.cookie('myuit_session', token, cookieOptions());
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return { user: this.publicUser(user), csrfToken };
  }
  publicUser(user: {
    id: string;
    email: string;
    displayName: string;
    timezone: string;
    academicProfile: unknown;
  }) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      timezone: user.timezone,
      academicProfile: user.academicProfile !== null,
    };
  }
  async logout(req: AuthRequest, res: Response) {
    await this.prisma.session.deleteMany({
      where: { tokenHash: req.session.tokenHash },
    });
    res.clearCookie('myuit_session', { ...cookieOptions(), maxAge: undefined });
  }
}
