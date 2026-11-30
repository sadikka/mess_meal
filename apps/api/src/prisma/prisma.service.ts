import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

function ensureDatabaseUrl() {
  if (!process.env.DATABASE_URL) {
    const fallbackUrl =
      process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL;
    if (fallbackUrl) {
      process.env.DATABASE_URL = fallbackUrl;
    }
  }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    ensureDatabaseUrl();
    super();
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
