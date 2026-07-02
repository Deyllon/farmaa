import "server-only";

import { z } from "zod";

const base64KeySchema = z
  .string()
  .regex(/^base64:/, "must start with base64:")
  .refine((value) => {
    const raw = Buffer.from(value.slice("base64:".length), "base64");
    return raw.length === 32;
  }, "must decode to exactly 32 bytes");

const serverEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url(),
  APP_ENCRYPTION_KEY: base64KeySchema,
  PII_INDEX_KEY: base64KeySchema,
  JWT_SECRET: z.string().min(32),
  ADMIN_BOOTSTRAP_TOKEN: z.string().min(16).optional().default(""),
  PAGARME_API_KEY: z.string().optional().default(""),
  PAGARME_WEBHOOK_SECRET: z.string().optional().default(""),
  WHATSAPP_ACCESS_TOKEN: z.string().optional().default(""),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(""),
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().optional().default("")
});

export function readServerEnv() {
  return serverEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    APP_ENCRYPTION_KEY: process.env.APP_ENCRYPTION_KEY,
    PII_INDEX_KEY: process.env.PII_INDEX_KEY,
    JWT_SECRET: process.env.JWT_SECRET,
    ADMIN_BOOTSTRAP_TOKEN: process.env.ADMIN_BOOTSTRAP_TOKEN,
    PAGARME_API_KEY: process.env.PAGARME_API_KEY,
    PAGARME_WEBHOOK_SECRET: process.env.PAGARME_WEBHOOK_SECRET,
    WHATSAPP_ACCESS_TOKEN: process.env.WHATSAPP_ACCESS_TOKEN,
    WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID,
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN
  });
}
