import { get, put } from '@vercel/blob';
import { type NextRequest, NextResponse } from 'next/server';

function getAuthMeUrl(request: NextRequest): string {
  const configured = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;
  if (configured) {
    return `${configured.replace(/\/$/, '')}/auth/me`;
  }
  return `${request.nextUrl.origin}/api/v1/auth/me`;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_FOLDERS = new Set(['uploads', 'avatars', 'receipts']);
const SAFE_INLINE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

async function authenticateRequest(
  request: NextRequest,
): Promise<{ id: string } | null> {
  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;
  const token = bearerToken || request.cookies.get('access_token')?.value;
  if (!token) return null;

  try {
    const res = await fetch(getAuthMeUrl(request), {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const user = (await res.json()) as { id?: string };
    return user?.id ? { id: user.id } : null;
  } catch {
    return null;
  }
}

function isValidBlobPathname(pathname: string): boolean {
  return (
    pathname.length > 0 &&
    !pathname.startsWith('/') &&
    !pathname.includes('..') &&
    !pathname.includes('\\')
  );
}

/** Serves private Vercel Blob files only to authenticated users. */
export async function GET(request: NextRequest) {
  const user = await authenticateRequest(request);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const pathname = request.nextUrl.searchParams.get('pathname')?.trim();
  if (!pathname || !isValidBlobPathname(pathname)) {
    return NextResponse.json({ error: 'Invalid or missing pathname' }, { status: 400 });
  }

  try {
    const result = await get(pathname, {
      access: 'private',
    });
    if (result === null) {
      return new NextResponse('Not found', { status: 404 });
    }
    if (result.statusCode !== 200) {
      return new NextResponse(null, { status: 304 });
    }

    const isSafeInline = SAFE_INLINE_TYPES.has(result.blob.contentType);
    const headers: Record<string, string> = {
      'Cache-Control': 'private, no-cache',
      'Content-Type': isSafeInline
        ? result.blob.contentType
        : 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    };
    if (!isSafeInline) {
      headers['Content-Disposition'] = 'attachment';
    }

    return new NextResponse(result.stream, { headers });
  } catch {
    return NextResponse.json(
      { error: 'Failed to retrieve blob from storage' },
      { status: 503 },
    );
  }
}

/** Uploads an authenticated user's receipt or image into private Vercel Blob storage. */
export async function POST(request: NextRequest) {
  const user = await authenticateRequest(request);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: 'File is required' }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: 'File exceeds 5 MB limit' },
      { status: 413 },
    );
  }
  if (!SAFE_INLINE_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: 'Unsupported file type. Allowed: JPEG, PNG, WebP, PDF' },
      { status: 415 },
    );
  }

  try {
    const rawFolder = formData.get('folder');
    const folder =
      typeof rawFolder === 'string' && ALLOWED_FOLDERS.has(rawFolder)
        ? rawFolder
        : 'uploads';
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'upload';
    const blob = await put(`${folder}/${user.id}/${safeName}`, file, {
      access: 'private',
      addRandomSuffix: true,
      contentType: file.type,
    });

    return NextResponse.json(
      {
        pathname: blob.pathname,
        url: `/api/blob?pathname=${encodeURIComponent(blob.pathname)}`,
        contentType: blob.contentType,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: 'Failed to upload blob to storage' },
      { status: 503 },
    );
  }
}
