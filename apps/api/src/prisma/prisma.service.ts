import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

export function resolveDatabaseUrl(): string | undefined {
  const direct =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING;
  if (direct) return direct;

  for (const [key, value] of Object.entries(process.env)) {
    if (
      value &&
      (key.endsWith('_DATABASE_URL') ||
        key.endsWith('_POSTGRES_PRISMA_URL') ||
        key.endsWith('_POSTGRES_URL')) &&
      /^postgres(ql)?:\/\//i.test(value)
    ) {
      return value;
    }
  }
  return undefined;
}

function ensureDatabaseUrl() {
  if (!process.env.DATABASE_URL) {
    const fallbackUrl = resolveDatabaseUrl();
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
