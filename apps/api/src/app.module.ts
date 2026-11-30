import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { EventsModule } from './events/events.module';
import { AuthModule } from './auth/auth.module';
import { MessModule } from './mess/mess.module';
import { MealsModule } from './meals/meals.module';
import { BazarModule } from './bazar/bazar.module';
import { AccountingModule } from './accounting/accounting.module';
import { ReportsModule } from './reports/reports.module';
import { AdminModule } from './admin/admin.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
      ignoreEnvFile: Boolean(process.env.VERCEL),
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    PrismaModule,
    EventsModule,
    NotificationsModule,
    AuthModule,
    MessModule,
    MealsModule,
    BazarModule,
    AccountingModule,
    ReportsModule,
    AdminModule,
  ],
})
export class AppModule {}
