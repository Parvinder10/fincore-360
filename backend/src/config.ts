import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('4000').transform((val) => parseInt(val, 10)),
  HOST: z.string().default('0.0.0.0'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().default('file:./dev.db'),
  JWT_SECRET: z.string().default('fincore360_super_secret_jwt_key_2026_secur3'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  AI_SUMMARY_ENABLED: z.string().default('true').transform((val) => val === 'true'),
});

export const config = envSchema.parse(process.env);
