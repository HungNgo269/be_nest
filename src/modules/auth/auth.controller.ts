import {
  Body,
  Controller,
  Get,
  Post,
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
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RefreshTokenGuard } from './guards/refresh-auth.guard';
import type {
  RequestWithUser,
  RequestWithRefreshToken,
} from './interface/request.interface';
import { Throttle } from '@nestjs/throttler';
import { extractClientIp } from './utils/ip.util';

const REFRESH_COOKIE_PATH = '/api/auth/refresh';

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
  @ApiOperation({ summary: 'User register' })
  @ApiResponse({ status: 201, description: 'Register successful' })
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.authService.register(dto, {
      ip: extractClientIp(req),
    });
    const tokens = await this.authService.getTokens(user.id, user.email);
    const userAgent = req.headers['user-agent'];
    await this.authService.addRefreshTokenInDb(
      user.id,
      tokens.refreshToken,
      userAgent ?? '',
    );

    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
    });

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
    });

    return { message: 'Registered and logged in', user };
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
    const user = await this.authService.login(dto, {
      ip: extractClientIp(req),
    });
    const tokens = await this.authService.getTokens(user.id, user.email);
    const userAgent = req.headers['user-agent'];
    await this.authService.addRefreshTokenInDb(
      user.id,
      tokens.refreshToken,
      userAgent ?? '',
    );
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
    });

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
    });
    return { message: 'Logged in', user };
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
    const rawRefreshToken: unknown = req.cookies?.['refreshToken'];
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

    res.clearCookie('accessToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });
    res.clearCookie('refreshToken', {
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
    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
    });

    if (tokens.refreshToken) {
      res.cookie('refreshToken', tokens.refreshToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'strict',
        path: REFRESH_COOKIE_PATH,
      });
    }

    return { message: 'Tokens refreshed' };
  }
}
