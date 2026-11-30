import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private async issueTokens(
    user: { id: string; email: string; platformRole: 'SUPER_ADMIN' | 'USER' },
    meta?: { userAgent?: string; ipAddress?: string },
  ) {
    const payload = {
      sub: user.id,
      email: user.email,
      platformRole: user.platformRole,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('JWT_ACCESS_SECRET') || 'dev-access-secret',
      expiresIn: (this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m') as any,
    });

    const rawRefresh = crypto.randomBytes(48).toString('hex');
    const tokenHash = this.hashToken(rawRefresh);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const record = await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        userAgent: meta?.userAgent,
        ipAddress: meta?.ipAddress,
      },
    });

    return { accessToken, refreshToken: rawRefresh, tokenRecordId: record.id };
  }

  async register(dto: RegisterDto, meta?: { userAgent?: string; ipAddress?: string }) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email.toLowerCase() }, { phone: dto.phone }] },
    });
    if (existing) {
      throw new ConflictException('Email or phone number is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName,
        fullNameBn: dto.fullNameBn,
        email: dto.email.toLowerCase(),
        phone: dto.phone,
        passwordHash,
      },
    });

    const tokens = await this.issueTokens(
      { id: user.id, email: user.email, platformRole: user.platformRole },
      meta,
    );

    const profile = await this.getMe(user.id);
    return {
      user: profile,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async login(dto: LoginDto, meta?: { userAgent?: string; ipAddress?: string }) {
    const identifier = dto.identifier.trim();
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
        deletedAt: null,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.issueTokens(
      { id: user.id, email: user.email, platformRole: user.platformRole },
      meta,
    );

    const profile = await this.getMe(user.id);
    return {
      user: profile,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async refresh(rawRefreshToken: string, meta?: { userAgent?: string; ipAddress?: string }) {
    const tokenHash = this.hashToken(rawRefreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: if token was already revoked, revoke all user tokens
    if (existing.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected. Please log in again.');
    }

    if (existing.expiresAt < new Date() || !existing.user.isActive) {
      throw new UnauthorizedException('Refresh token expired');
    }

    const next = await this.issueTokens(
      {
        id: existing.user.id,
        email: existing.user.email,
        platformRole: existing.user.platformRole,
      },
      meta,
    );

    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), replacedByTokenId: next.tokenRecordId },
    });

    return {
      accessToken: next.accessToken,
      refreshToken: next.refreshToken,
    };
  }

  async logout(rawRefreshToken?: string) {
    if (rawRefreshToken) {
      const tokenHash = this.hashToken(rawRefreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { message: 'Logged out successfully' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const identifier = dto.identifier.trim();
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: identifier.toLowerCase() }, { phone: identifier }] },
    });

    if (!user) {
      return { message: 'If the account exists, an OTP has been sent.' };
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { otpCode, otpExpiresAt },
    });

    // In production, send via SMS/Email provider; returned in dev for testing
    return {
      message: 'OTP generated and sent to your registered phone/email.',
      ...(process.env.NODE_ENV !== 'production' ? { devOtp: otpCode } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const identifier = dto.identifier.trim();
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: identifier.toLowerCase() }, { phone: identifier }] },
    });

    if (
      !user ||
      !user.otpCode ||
      user.otpCode !== dto.otpCode ||
      !user.otpExpiresAt ||
      user.otpExpiresAt < new Date()
    ) {
      throw new BadRequestException('Invalid or expired OTP code');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, otpCode: null, otpExpiresAt: null },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Password reset successful. Please log in.' };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        fullNameBn: true,
        email: true,
        phone: true,
        platformRole: true,
        avatarUrl: true,
        memberships: {
          where: { status: { in: ['ACTIVE', 'PENDING'] } },
          include: {
            mess: {
              select: {
                id: true,
                name: true,
                nameBn: true,
                code: true,
                area: true,
                address: true,
                subscriptionTier: true,
                maxMembers: true,
              },
            },
          },
        },
      },
    });

    if (!user) throw new UnauthorizedException('User not found');

    return {
      ...user,
      memberships: user.memberships.map((m) => ({
        id: m.id,
        messId: m.messId,
        messName: m.mess.name,
        messNameBn: m.mess.nameBn,
        messCode: m.mess.code,
        area: m.mess.area,
        address: m.mess.address,
        subscriptionTier: m.mess.subscriptionTier,
        maxMembers: m.mess.maxMembers,
        role: m.role,
        status: m.status,
      })),
    };
  }

  private normalizeAvatarUrl(avatarUrl: string | null | undefined): string | null | undefined {
    if (avatarUrl === undefined) return undefined;
    if (avatarUrl === null) return null;
    const trimmed = avatarUrl.trim();
    if (!trimmed) return null;
    if (trimmed.length > 1024) {
      throw new BadRequestException('Avatar URL is too long');
    }
    if (trimmed.startsWith('/api/blob?pathname=')) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return trimmed;
      }
    } catch {}
    throw new BadRequestException('Invalid avatar URL');
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    if (dto.phone) {
      const cleanPhone = dto.phone.trim();
      const existing = await this.prisma.user.findFirst({
        where: { phone: cleanPhone, id: { not: userId } },
      });
      if (existing) {
        throw new ConflictException('এই মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে / Phone number already in use');
      }
    }

    const normalizedAvatarUrl = this.normalizeAvatarUrl(dto.avatarUrl);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.fullNameBn !== undefined ? { fullNameBn: dto.fullNameBn?.trim() || null } : {}),
        ...(dto.phone ? { phone: dto.phone.trim() } : {}),
        ...(normalizedAvatarUrl !== undefined ? { avatarUrl: normalizedAvatarUrl } : {}),
      },
    });
    return this.getMe(userId);
  }
}
