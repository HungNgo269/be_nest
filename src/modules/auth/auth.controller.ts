import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import {
  AUTH_COOKIE_ACCESS_TOKEN,
  AUTH_COOKIE_REFRESH_TOKEN,
  REFRESH_COOKIE_PATH,
} from './constants/auth.constants';
import { LoginDto } from './dto/login.dto';
import { RequestRegisterCodeDto } from './dto/request-register-code.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RefreshTokenGuard } from './guards/refresh-auth.guard';
import type {
  RequestWithRefreshToken,
  RequestWithUser,
} from './interface/request.interface';
import { extractClientIp } from './utils/ip.util';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(AuthController.name);
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'Send register email verification code' })
  @ApiResponse({ status: 200, description: 'Register code sent' })
  @Post('register/request-code')
  async requestRegisterCode(@Body() dto: RequestRegisterCodeDto) {
    return this.authService.requestRegisterEmailCode(dto);
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'User register' })
  @ApiResponse({ status: 201, description: 'Register successful' })
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
  ) {
    const result = await this.authService.register(dto, {
      ip: extractClientIp(req),
      userAgent: req.headers['user-agent'],
    });

    return {
      message: 'Registered successfully. Please sign in.',
      user: result.user,
    };
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'User login' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, {
      ip: extractClientIp(req),
      userAgent: req.headers['user-agent'],
    });

    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie(AUTH_COOKIE_ACCESS_TOKEN, result.tokens.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
    });

    res.cookie(AUTH_COOKIE_REFRESH_TOKEN, result.tokens.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
    });

    return {
      message: result.otpTriggered
        ? 'Logged in. New IP detected, OTP email sent.'
        : 'Logged in',
      user: result.user,
      tokens: result.tokens,
      otpTriggered: result.otpTriggered,
    };
  }

  @ApiOperation({ summary: 'Verify email with JWT token' })
  @ApiResponse({ status: 200, description: 'Email verification successful' })
  @Get('verify-email')
  async verifyEmail(@Query('token') token: string) {
    return this.authService.verifyEmailToken(token);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'User logout' })
  @ApiResponse({ status: 200, description: 'Logout successful' })
  @Get('logout')
  async logout(
    @Req() req: RequestWithUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = req.user;
    const rawRefreshToken: unknown = req.cookies?.[AUTH_COOKIE_REFRESH_TOKEN];
    const refreshToken =
      typeof rawRefreshToken === 'string' ? rawRefreshToken : undefined;

    if (refreshToken) {
      const tokenId = await this.authService.findRefreshTokenId(
        user.userId,
        refreshToken,
      );
      if (tokenId) {
        await this.authService.removeSpecificRefreshToken(tokenId);
      }
    } else {
      await this.authService.removeRefreshTokenInDb(user.userId);
    }

    res.clearCookie(AUTH_COOKIE_ACCESS_TOKEN, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });
    res.clearCookie(AUTH_COOKIE_REFRESH_TOKEN, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
    });
    return { message: 'Logged out successfully' };
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UseGuards(RefreshTokenGuard)
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({ status: 200, description: 'Tokens refreshed' })
  @Post('refresh')
  async refresh(
    @Req() req: RequestWithRefreshToken,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.userId;
    const refreshToken = req.user.refreshToken;
    const tokens = await this.authService.refreshTokens(userId, refreshToken);

    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie(AUTH_COOKIE_ACCESS_TOKEN, tokens.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
    });

    if (tokens.refreshToken) {
      res.cookie(AUTH_COOKIE_REFRESH_TOKEN, tokens.refreshToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'strict',
        path: REFRESH_COOKIE_PATH,
      });
    }

    return {
      message: 'Tokens refreshed',
      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    };
  }
}
