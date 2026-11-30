import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
})
export class EventsGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
      });
      client.data.userId = payload.sub;
      client.data.platformRole = payload.platformRole;
      client.join(`user:${payload.sub}`);
    } catch {
      client.disconnect();
    }
  }

  @SubscribeMessage('joinMess')
  async handleJoinMess(
    @ConnectedSocket() client: Socket,
    @MessageBody() messId: string,
  ) {
    const userId = client.data.userId;
    if (!userId || !messId) return { joined: false };

    if (client.data.platformRole === 'SUPER_ADMIN') {
      client.join(`mess:${messId}`);
      return { joined: true };
    }

    const membership = await this.prisma.messMember.findUnique({
      where: { messId_userId: { messId, userId } },
    });
    if (membership && membership.status === 'ACTIVE') {
      client.join(`mess:${messId}`);
      return { joined: true };
    }
    return { joined: false };
  }

  emitToMess(messId: string, event: string, payload: unknown) {
    this.server?.to(`mess:${messId}`).emit(event, payload);
  }

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }
}
