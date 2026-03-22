import { JwtService } from '@nestjs/jwt';
import { Injectable } from '@nestjs/common';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import {
  NOTIFICATION_BADGE_EVENT,
  NOTIFICATION_SOCKET_NAMESPACE,
  NOTIFICATION_USER_ROOM_PREFIX,
} from './constants/notifications-socket.constants';
import type { SocketJwtPayload } from './interface/notifications-socket.interface';

const buildUserRoom = (userId: string) =>
  `${NOTIFICATION_USER_ROOM_PREFIX}${userId}`;

@Injectable()
@WebSocketGateway({
  namespace: NOTIFICATION_SOCKET_NAMESPACE,
  cors: {
    origin: true,
    credentials: true,
  },
})
export class NotificationsGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(NotificationsGateway.name);
  }

  async handleConnection(client: Socket) {
    try {
      const jwtSecret = process.env.JWT_ACCESS_SECRET;
      if (!jwtSecret) {
        this.logger.warn(
          'JWT_ACCESS_SECRET is missing. Notification socket auth is disabled.',
        );
        client.disconnect();
        return;
      }

      const token = this.extractAccessToken(client);
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = await this.jwtService.verifyAsync<SocketJwtPayload>(
        token,
        { secret: jwtSecret },
      );
      if (!payload?.userId) {
        client.disconnect();
        return;
      }

      await client.join(buildUserRoom(payload.userId));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Socket auth error';
      this.logger.warn(`Notification socket auth failed: ${message}`);
      client.disconnect();
    }
  }

  emitUnreadCount(userId: string, unreadCount: number) {
    if (!this.server) {
      return;
    }
    this.server
      .to(buildUserRoom(userId))
      .emit(NOTIFICATION_BADGE_EVENT, { unreadCount });
  }

  private extractAccessToken(client: Socket): string | null {
    const handshakeAuth: unknown = client.handshake.auth;
    if (handshakeAuth && typeof handshakeAuth === 'object') {
      const tokenValue = (handshakeAuth as { token?: unknown }).token;
      if (typeof tokenValue === 'string' && tokenValue.trim().length > 0) {
        return tokenValue;
      }
    }

    const cookieHeader = client.handshake.headers.cookie;
    if (!cookieHeader) {
      return null;
    }

    const cookies = cookieHeader
      .split(';')
      .reduce<Record<string, string>>((acc, part) => {
        const [rawKey, ...rawValue] = part.trim().split('=');
        if (!rawKey) {
          return acc;
        }
        acc[rawKey] = decodeURIComponent(rawValue.join('=') ?? '');
        return acc;
      }, {});
    return cookies.accessToken ?? null;
  }
}

