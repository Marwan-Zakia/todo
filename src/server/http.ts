import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, type ZodType } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const NO_STORE = { 'Cache-Control': 'no-store' };

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, { ...init, headers: { ...NO_STORE, ...init?.headers } });
}

/** Wraps a route handler: maps HttpError / ZodError to JSON errors and logs everything else. */
export function handle<C>(fn: (req: NextRequest, ctx: C) => Promise<NextResponse>) {
  return async (req: NextRequest, ctx: C): Promise<NextResponse> => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) return NextResponse.json({ ok: false, error: err.message }, { status: err.status, headers: NO_STORE });
      if (err instanceof ZodError)
        return NextResponse.json({ ok: false, error: err.issues[0]?.message ?? 'Invalid input' }, { status: 400, headers: NO_STORE });
      console.error('Unhandled route error', req.nextUrl.pathname, err);
      return NextResponse.json({ ok: false, error: 'Something went wrong' }, { status: 500, headers: NO_STORE });
    }
  };
}

export async function readJson<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  const body: unknown = await req.json().catch(() => {
    throw new HttpError(400, 'Body must be JSON');
  });
  return schema.parse(body);
}
