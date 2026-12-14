import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must start with postgresql://').optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).optional(),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  CLIENT_URL: z.string().url('CLIENT_URL must be a full URL, e.g. http://localhost:5173'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().optional(),
  WATCH_REGION: z.string().regex(/^[A-Z]{2}$/, 'WATCH_REGION must be a two-letter country code, e.g. GB').optional(),
});

const REQUIRED=['TMDB_API_KEY'];
const DATABASE_PARTS=['DB_HOST','DB_NAME','DB_PASSWORD','DB_USER'];


export function checkEnv() {
  const result = schema.safeParse(process.env);
  const problems = result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);

  const required = process.env.DATABASE_URL ? REQUIRED : [...REQUIRED, ...DATABASE_PARTS];

  
  for (const name of required) {
    if (!process.env[name]) problems.push(`${name}: missing`);
  }

  if (problems.length > 0) {
    console.error('\nThe server cannot start because of its environment settings:\n');
    for (const problem of problems) console.error(`  • ${problem}`);
    console.error('\nCheck server/.env and try again.\n');
    process.exit(1);
  }
}