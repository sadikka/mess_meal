import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { type Express } from 'express';
import { AppModule } from './app.module';
import { configureNestApp } from './app.setup';
export { resolveDatabaseUrl } from './prisma/prisma.service';

const globalForApi = globalThis as typeof globalThis & {
  __smartMessApiPromise?: Promise<Express>;
};

/** Returns a cached Express instance backed by NestJS for serverless invocations. */
export async function getApiHandler(): Promise<Express> {
  if (!globalForApi.__smartMessApiPromise) {
    globalForApi.__smartMessApiPromise = (async () => {
      const expressApp = express();
      const app = await NestFactory.create(
        AppModule,
        new ExpressAdapter(expressApp),
        { logger: ['error', 'warn'] },
      );
      configureNestApp(app);
      await app.init();
      return expressApp;
    })().catch((err) => {
      globalForApi.__smartMessApiPromise = undefined;
      throw err;
    });
  }
  return globalForApi.__smartMessApiPromise;
}
