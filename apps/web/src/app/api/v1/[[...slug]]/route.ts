import { EventEmitter } from 'events';
import { Readable } from 'stream';
import { getApiHandler } from '@smart-mess/api';
import { type NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function hasDatabaseConfig(): boolean {
  return Boolean(
    process.env.DATABASE_URL ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.POSTGRES_URL,
  );
}

async function runExpressRequest(request: NextRequest): Promise<NextResponse> {
  if (!hasDatabaseConfig()) {
    return NextResponse.json(
      {
        message:
          'Database is not configured on this deployment. Add DATABASE_URL in Vercel Environment Variables.',
      },
      { status: 503 },
    );
  }

  const app = await getApiHandler();
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const bodyBuffer = hasBody
    ? Buffer.from(await request.arrayBuffer())
    : Buffer.alloc(0);

  const reqStream = new Readable({
    read() {
      if (bodyBuffer.length > 0) {
        this.push(bodyBuffer);
      }
      this.push(null);
    },
  });

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });
  if (hasBody) {
    headers['content-length'] = String(bodyBuffer.length);
  }

  const req = Object.assign(reqStream, {
    url: `${request.nextUrl.pathname}${request.nextUrl.search}`,
    originalUrl: `${request.nextUrl.pathname}${request.nextUrl.search}`,
    method: request.method,
    headers,
    ip: headers['x-forwarded-for']?.split(',')[0]?.trim() || '127.0.0.1',
    socket: {
      remoteAddress:
        headers['x-forwarded-for']?.split(',')[0]?.trim() || '127.0.0.1',
      encrypted: request.nextUrl.protocol === 'https:',
    },
    connection: {
      remoteAddress:
        headers['x-forwarded-for']?.split(',')[0]?.trim() || '127.0.0.1',
    },
  });

  return new Promise<NextResponse>((resolve, reject) => {
    const resEmitter = new EventEmitter();
    const rawHeaders = new Map<string, string | string[]>();
    const chunks: Buffer[] = [];

    const res: any = Object.assign(resEmitter, {
      statusCode: 200,
      statusMessage: 'OK',
      headersSent: false,
      locals: {},
      setHeader(name: string, value: number | string | readonly string[]) {
        const key = name.toLowerCase();
        const normalized = Array.isArray(value)
          ? value.map(String)
          : String(value);
        rawHeaders.set(key, normalized);
        return res;
      },
      getHeader(name: string) {
        return rawHeaders.get(name.toLowerCase());
      },
      getHeaders() {
        return Object.fromEntries(rawHeaders.entries());
      },
      getHeaderNames() {
        return Array.from(rawHeaders.keys());
      },
      hasHeader(name: string) {
        return rawHeaders.has(name.toLowerCase());
      },
      removeHeader(name: string) {
        rawHeaders.delete(name.toLowerCase());
      },
      append(name: string, value: string | string[]) {
        const key = name.toLowerCase();
        const prev = rawHeaders.get(key);
        const nextValues = Array.isArray(value) ? value : [value];
        if (!prev) {
          rawHeaders.set(key, nextValues);
        } else {
          const prevArr = Array.isArray(prev) ? prev : [prev];
          rawHeaders.set(key, [...prevArr, ...nextValues]);
        }
        return res;
      },
      writeHead(
        code: number,
        reasonOrHeaders?: string | Record<string, string | string[]>,
        maybeHeaders?: Record<string, string | string[]>,
      ) {
        res.statusCode = code;
        const hdrs =
          typeof reasonOrHeaders === 'object' ? reasonOrHeaders : maybeHeaders;
        if (hdrs) {
          for (const [k, v] of Object.entries(hdrs)) {
            res.setHeader(k, v);
          }
        }
        res.headersSent = true;
        return res;
      },
      write(chunk: any, encoding?: BufferEncoding) {
        if (chunk !== undefined && chunk !== null) {
          chunks.push(
            Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding),
          );
        }
        return true;
      },
      end(chunk?: any, encoding?: BufferEncoding) {
        if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
          chunks.push(
            Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding),
          );
        }
        res.headersSent = true;
        res.emit('finish');

        const responseHeaders = new Headers();
        for (const [key, val] of rawHeaders.entries()) {
          if (key === 'transfer-encoding' || key === 'content-length') continue;
          if (Array.isArray(val)) {
            for (const item of val) {
              responseHeaders.append(key, item);
            }
          } else {
            responseHeaders.set(key, val);
          }
        }

        const status = res.statusCode || 200;
        const noBodyStatus = status === 204 || status === 304;
        const body = noBodyStatus ? null : Buffer.concat(chunks);
        resolve(new NextResponse(body, { status, headers: responseHeaders }));
        return res;
      },
    });

    try {
      (app as any)(req, res);
    } catch (err) {
      reject(err);
    }
  });
}

export const GET = runExpressRequest;
export const POST = runExpressRequest;
export const PUT = runExpressRequest;
export const PATCH = runExpressRequest;
export const DELETE = runExpressRequest;
export const OPTIONS = runExpressRequest;
export const HEAD = runExpressRequest;
