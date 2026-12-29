import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import { randomBytes, createHash } from 'crypto';
import { DatabaseService } from '../../database/database.service';
import { UserRole } from '../../generated/prisma/enums';

interface PendingOAuth {
  nonce: string;
  codeVerifier: string;
  expiresAt: number;
}

interface ExchangeEntry {
  accessToken: string;
  expiresAt: number;
}

@Injectable()
export class GoogleAuthService {
  private readonly oauthClient: OAuth2Client;
  private readonly clientId: string;
  private readonly redirectUri: string;

  // In-memory stores for single-instance dev/prod. Move to Redis if scaling horizontally.
  private readonly pendingStates = new Map<string, PendingOAuth>();
  private readonly exchangeCodes = new Map<string, ExchangeEntry>();

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly databaseService: DatabaseService,
  ) {
    this.clientId = this.configService.getOrThrow<string>('GOOGLE_CLIENT_ID');
    const clientSecret = this.configService.getOrThrow<string>(
      'GOOGLE_CLIENT_SECRET',
    );
    this.redirectUri = this.configService.getOrThrow<string>(
      'GOOGLE_CALLBACK_URL',
    );

    this.oauthClient = new OAuth2Client(
      this.clientId,
      clientSecret,
      this.redirectUri,
    );
  }

  createAuthorizationUrl(): { url: string; state: string } {
    this.cleanupExpired();

    const state = randomBytes(32).toString('hex');
    const nonce = randomBytes(32).toString('hex');
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');

    this.pendingStates.set(state, {
      nonce,
      codeVerifier,
      expiresAt: Date.now() + 5 * 60 * 1000, // 5 min
    });

    const url = this.oauthClient.generateAuthUrl({
      access_type: 'online',
      scope: ['openid', 'email', 'profile'],
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256' as any,
      prompt: 'select_account',
    });

    return { url, state };
  }

  async handleCallback(
    code: string,
    returnedState: string,
    cookieState?: string,
  ): Promise<string> {
    if (
      !code ||
      !returnedState ||
      !cookieState ||
      returnedState !== cookieState
    ) {
      throw new UnauthorizedException('Invalid OAuth state.');
    }

    const pending = this.pendingStates.get(returnedState);
    this.pendingStates.delete(returnedState);

    if (!pending || pending.expiresAt < Date.now()) {
      throw new UnauthorizedException('OAuth state expired or not found.');
    }

    // 1. Exchange authorization code for Google tokens
    const { tokens } = await this.oauthClient.getToken({
      code,
      codeVerifier: pending.codeVerifier,
      redirect_uri: this.redirectUri,
    });

    if (!tokens.id_token) {
      throw new UnauthorizedException('Google did not return an ID token.');
    }

    // 2. Verify OIDC ID token signature, issuer, audience, and expiry
    const ticket = await this.oauthClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: this.clientId,
    });

    const payload = ticket.getPayload();
    if (!payload) {
      throw new UnauthorizedException('Invalid Google ID token payload.');
    }

    if (payload.nonce !== pending.nonce) {
      throw new UnauthorizedException('OIDC nonce mismatch.');
    }

    if (!payload.email || !payload.email_verified) {
      throw new UnauthorizedException('Google email is missing or unverified.');
    }

    const googleSub = payload.sub;
    const email = payload.email.toLowerCase();

    const firstName =
      payload.given_name ?? payload.name?.split(' ')[0] ?? email.split('@')[0];
    const lastName =
      payload.family_name ?? payload.name?.split(' ').slice(1).join(' ') ?? '';

    // 3. Find or link user (new users must be assigned a role before access)
    let user = await this.databaseService.user.findUnique({
      where: { googleSub },
    });

    if (!user) {
      const existingByEmail = await this.databaseService.user.findUnique({
        where: { email },
      });

      if (existingByEmail) {
        user = await this.databaseService.user.update({
          where: { userId: existingByEmail.userId },
          data: { googleSub },
        });
      } else {
        user = await this.databaseService.user.create({
          data: {
            email,
            firstName,
            lastName,
            googleSub,
            role: UserRole.WAITING_ASSIGNMENT,
          },
        });
      }
    }

    // 4. Sign the SAME JWT format your AuthGuard / RolesGuard expect
    const accessToken = await this.jwtService.signAsync({
      sub: user.userId,
      userId: user.userId,
      email: user.email,
      role: user.role,
    });

    // 5. Store behind a 60s single-use exchange code
    const exchangeCode = randomBytes(32).toString('hex');
    this.exchangeCodes.set(exchangeCode, {
      accessToken,
      expiresAt: Date.now() + 60 * 1000,
    });

    return exchangeCode;
  }

  exchangeCodeForToken(code: string): { access_token: string } {
    if (!code) {
      throw new BadRequestException('Exchange code is required.');
    }

    const entry = this.exchangeCodes.get(code);
    this.exchangeCodes.delete(code); // single-use

    if (!entry || entry.expiresAt < Date.now()) {
      throw new UnauthorizedException('Invalid or expired exchange code.');
    }

    return { access_token: entry.accessToken };
  }

  private cleanupExpired() {
    const now = Date.now();
    for (const [k, v] of this.pendingStates) {
      if (v.expiresAt < now) this.pendingStates.delete(k);
    }
    for (const [k, v] of this.exchangeCodes) {
      if (v.expiresAt < now) this.exchangeCodes.delete(k);
    }
  }
}
