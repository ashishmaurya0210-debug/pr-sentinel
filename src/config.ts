import 'dotenv/config';

// All config comes from environment variables. Secrets never live in code.
function int(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (Number.isNaN(value)) throw new Error(`${name} must be an integer, got "${raw}"`);
  return value;
}

export const config = {
  port: int('PORT', 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
} as const;
