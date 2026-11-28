import 'server-only';
import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional().default(''),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().optional().default(''),
  NODE_ENV: z.string().optional().default('development'),
});

type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  cached ??= schema.parse(process.env);
  return cached;
}

export const isProduction = () => env().NODE_ENV === 'production';
