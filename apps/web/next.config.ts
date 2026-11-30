import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@smart-mess/shared', '@smart-mess/types'],
  serverExternalPackages: [
    '@smart-mess/api',
    '@prisma/client',
    'prisma',
    '@nestjs/common',
    '@nestjs/config',
    '@nestjs/core',
    '@nestjs/jwt',
    '@nestjs/passport',
    '@nestjs/platform-express',
    '@nestjs/platform-socket.io',
    '@nestjs/swagger',
    '@nestjs/throttler',
    '@nestjs/websockets',
    'bcryptjs',
    'class-transformer',
    'class-validator',
    'cookie-parser',
    'decimal.js',
    'express',
    'helmet',
    'ioredis',
    'passport',
    'passport-jwt',
    'reflect-metadata',
    'socket.io',
    'swagger-ui-express',
  ],
  outputFileTracingRoot: path.join(__dirname, '../../'),
  outputFileTracingIncludes: {
    '/api/v1/**': [
      '../../node_modules/.prisma/**/*',
      '../../node_modules/@prisma/client/**/*',
      '../../apps/api/dist/**/*',
    ],
  },
};

export default nextConfig;
