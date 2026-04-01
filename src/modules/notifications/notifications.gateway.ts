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
    const { token } = (client.handshake.auth ?? {}) as { token?: unknown };
    if (typeof token === 'string' && token.trim()) {
      return token;
    }

    return this.extractCookie(client.handshake.headers.cookie, 'accessToken');
  }

  private extractCookie(
    cookieHeader: string | undefined,
    name: string,
  ): string | null {
    if (!cookieHeader) return null;

    for (const part of cookieHeader.split(';')) {
      const eqIdx = part.indexOf('=');
      if (eqIdx === -1) continue;

      const key = part.slice(0, eqIdx).trim();
      if (key === name) {
        return decodeURIComponent(part.slice(eqIdx + 1).trim()) || null;
      }
    }
    return null;
  }
}
