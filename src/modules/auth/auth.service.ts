import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import * as argon2 from 'argon2';
import { JwtService } from '@nestjs/jwt';
import { buildUniqueHandle } from './helpers/handle.helper';
import { normalizeIpAddress } from './utils/ip.util';
import { GeoIpService } from './geo-ip.service';
import type { AuthEvent } from '@prisma/client';
import { ElasticsearchService } from '../elasticsearch/elasticsearch.service';

type AuthMetadata = {
  ip?: string | null;
};

const USERS_INDEX = 'users';

@Injectable()
export class AuthService {
  constructor(
    private readonly database: DatabaseService,
    private jwtService: JwtService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
    private readonly geoIpService: GeoIpService,
    private readonly elasticsearchService: ElasticsearchService,
  ) {
    this.logger.setContext(AuthService.name);
  }

  private async logAuthEvent(
    userId: string,
    event: AuthEvent,
    metadata?: AuthMetadata,
  ) {
    const ipAddress = normalizeIpAddress(metadata?.ip);
    const geo = await this.geoIpService.resolveGeoFromIp(ipAddress);

    try {
      await this.database.loginLog.create({
        data: {
          userId,
          event,
          ipAddress,
          ipLat: geo?.ipLat ?? null,
          ipLng: geo?.ipLng ?? null,
          ipCity: geo?.ipCity ?? null,
          ipRegion: geo?.ipRegion ?? null,
          ipCountry: geo?.ipCountry ?? null,
          ipIsp: geo?.ipIsp ?? null,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown login log error';
      this.logger.warn(
        `Failed to write auth log for user ${userId}: ${message}`,
      );
    }
  }

  async register(credentials: RegisterDto, metadata?: AuthMetadata) {
    const { email, password, ...rest } = credentials;
    const authMetadata: AuthMetadata = {
      ip: metadata?.ip,
    };

    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      throw new BadRequestException('This Email is already used');
    }
    const hashedPassword = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    const id = this.snowflake.generate().toString();

    const handle = await buildUniqueHandle(email, async (candidate) =>
      Boolean(
        await this.database.user.findUnique({ where: { handle: candidate } }),
      ),
    );

    const createdUser = await this.database.user.create({
      data: {
        id: id,
        email: email,
        password: hashedPassword,
        handle: handle,
        ...rest,
      },
    });
    await this.syncRegisteredUserToSearch(createdUser);

    await this.logAuthEvent(createdUser.id, 'REGISTER', authMetadata);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _password, ...safeUser } = createdUser;
    return safeUser;
  }

  private async syncRegisteredUserToSearch(user: {
    id: string;
    name: string;
    handle: string | null;
    bio?: string | null;
  }) {
    try {
      await this.elasticsearchService.indexDocument(USERS_INDEX, user.id, {
        id: user.id,
        name: user.name,
        handle: user.handle,
        username: user.handle,
        bio: user.bio ?? null,
      });
    } catch (error) {
      this.logger.warn(
        `User ${user.id} registered in database but failed to sync to Elasticsearch: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  async login(credentials: LoginDto, metadata?: AuthMetadata) {
    const { email, password } = credentials;
    const authMetadata: AuthMetadata = {
      ip: metadata?.ip,
    };

    const user = await this.database.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Wrong credentials');
    }
    const isPasswordValid = await argon2.verify(user.password, password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Wrong credentials');
    }

    await this.logAuthEvent(user.id, 'LOGIN', authMetadata);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _password, ...safeUser } = user;
    return safeUser;
  }
  async logout(credentials: LoginDto) {
    const { email, password } = credentials;

    const user = await this.database.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Wrong credentials');
    }
    const isPasswordValid = await argon2.verify(user.password, password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Wrong credentials');
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _password, ...safeUser } = user;
    return safeUser;
  }
  async validateUser(email: string, password: string) {
    const user = await this.database.user.findUnique({
      where: { email },
    });

    if (!user) {
      return null;
    }

    const isPasswordValid = await argon2.verify(user.password, password);

    if (!isPasswordValid) {
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _password, ...safeUser } = user;
    return safeUser;
  }
  async getTokens(userId: string, email: string) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { userId, email },
        {
          secret: process.env.JWT_ACCESS_SECRET as string,
          expiresIn: '15m',
        },
      ),
      this.jwtService.signAsync(
        { userId, email },
        {
          secret: process.env.JWT_REFRESH_SECRET as string,
          expiresIn: '7d',
        },
      ),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }
  async addRefreshTokenInDb(
    userId: string,
    refreshToken: string,
    userAgent: string,
  ) {
    const hashedRefreshToken = await argon2.hash(refreshToken, {
      type: argon2.argon2id,
    });
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    await this.database.refreshToken.create({
      data: {
        userId: userId,
        token: hashedRefreshToken,
        expiresAt: expiresAt,
        deviceInfo: userAgent || 'Unknown Device',
      },
    });
  }
  async removeRefreshTokenInDb(userId: string) {
    await this.database.refreshToken.deleteMany({
      where: { userId },
    });
  }

  async removeSpecificRefreshToken(tokenId: string) {
    await this.database.refreshToken.delete({
      where: { id: tokenId },
    });
  }

  async findRefreshTokenId(
    userId: string,
    refreshToken: string,
  ): Promise<string | null> {
    const tokensStored = await this.database.refreshToken.findMany({
      where: { userId },
    });

    if (!tokensStored.length) return null;

    const matchedToken = await Promise.any(
      tokensStored.map(async (tokenStored) => {
        const isValid = await argon2.verify(tokenStored.token, refreshToken);
        if (isValid) return tokenStored;
        throw new Error();
      }),
    ).catch(() => null);

    return matchedToken?.id || null;
  }

  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.database.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new ForbiddenException('Access Denied');

    const tokensStored = await this.database.refreshToken.findMany({
      where: { userId },
    });

    if (!tokensStored.length) throw new ForbiddenException('Access Denied');

    const matchedToken = await Promise.any(
      tokensStored.map(async (tokenStored) => {
        const isValid = await argon2.verify(tokenStored.token, refreshToken);
        if (isValid) return tokenStored;
        throw new Error();
      }),
    ).catch(() => null);

    if (!matchedToken) throw new ForbiddenException('Access Denied');

    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const decoded = this.jwtService.decode(refreshToken);

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      if (!decoded || (decoded.exp && decoded.exp * 1000 < Date.now())) {
        throw new ForbiddenException('Refresh token expired');
      }
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      throw new ForbiddenException('Invalid refresh token');
    }

    const now = new Date();
    const expiresIn = matchedToken.expiresAt.getTime() - now.getTime();
    const THRESHOLD = 3 * 24 * 60 * 60 * 1000;

    if (expiresIn < THRESHOLD) {
      await this.database.refreshToken.delete({
        where: { id: matchedToken.id },
      });

      const tokens = await this.getTokens(user.id, user.email);
      await this.addRefreshTokenInDb(
        user.id,
        tokens.refreshToken,
        matchedToken.deviceInfo ?? 'Unknown',
      );
      return tokens;
    } else {
      const payload = { userId: user.id, email: user.email };
      const accessToken = await this.jwtService.signAsync(payload, {
        secret: process.env.JWT_ACCESS_SECRET as string,
        expiresIn: '15m',
      });

      return {
        accessToken,
        refreshToken: null,
      };
    }
  }
}
