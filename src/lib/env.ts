import { z } from "zod";

/**
 * Central env validation (skill §2: fail fast, secrets never logged).
 * Defaults are local-dev placeholders only; production must set real
 * values via .env.local (never committed — see .env.example).
 */
const envSchema = z.object({
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/obsidian_ref"),
  JWT_SECRET: z.string().min(32).default("dev-only-secret-change-me-before-deploying-32chars"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4010),
});

export const env = envSchema.parse(process.env);
export type Env = z.infer<typeof envSchema>;
