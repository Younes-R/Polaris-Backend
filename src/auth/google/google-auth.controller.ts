import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { GoogleAuthService } from './google-auth.service';

const OAUTH_STATE_COOKIE = 'google_oauth_state';

@ApiTags('auth')
@Controller('auth/google')
export class GoogleAuthController {
  private readonly frontendUrl: string;

  constructor(
    private readonly googleAuthService: GoogleAuthService,
    private readonly configService: ConfigService,
  ) {
    this.frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');
  }

  @Get()
  @ApiOperation({
    summary: 'Redirect user to Google OAuth2/OIDC consent screen',
  })
  redirectToGoogle(@Res() res: Response) {
    const { url, state } = this.googleAuthService.createAuthorizationUrl();

    res.cookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 5 * 60 * 1000,
    });

    return res.redirect(url);
  }

  @Get('callback')
  @ApiOperation({ summary: 'Handle Google OAuth2/OIDC callback' })
  async callback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const cookieState = req.cookies?.[OAUTH_STATE_COOKIE];
    res.clearCookie(OAUTH_STATE_COOKIE);

    if (error) {
      return res.redirect(
        `${this.frontendUrl}/login?error=${encodeURIComponent(error)}`,
      );
    }

    try {
      const exchangeCode = await this.googleAuthService.handleCallback(
        code,
        state,
        cookieState,
      );
      return res.redirect(
        `${this.frontendUrl}/auth/callback?code=${encodeURIComponent(exchangeCode)}`,
      );
    } catch {
      return res.redirect(`${this.frontendUrl}/login?error=google_auth_failed`);
    }
  }

  @Post('exchange')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Exchange single-use OAuth code for JWT access_token',
  })
  exchange(@Body('code') code: string) {
    return this.googleAuthService.exchangeCodeForToken(code);
  }
}
