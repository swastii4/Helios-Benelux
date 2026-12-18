import { z } from "zod";
import { locales } from "@/lib/i18n";

/**
 * Lead payload shared by the browser forms and /api/leads (PRD 7.6).
 * Mirrors the group lead service contract: one brand, an intent per form, consent recorded.
 */
export const leadIntents = ["team", "general", "advies", "ai", "partner", "callback"] as const;
export type LeadIntent = (typeof leadIntents)[number];

export const leadSchema = z.object({
  intent: z.enum(leadIntents),
  locale: z.enum(locales),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).default(""),
  company: z.string().trim().max(160).default(""),
  website: z.string().trim().max(200).default(""),
  country: z.string().trim().max(20).default(""),
  message: z.string().trim().max(1000).default(""),
  newsletter: z.boolean().default(false),
  consent: z.literal(true),
  /** Form-specific structured data, e.g. the team composition from the team-builder. */
  details: z.record(z.string(), z.unknown()).default({}),
  pagePath: z.string().max(300).default(""),
  turnstileToken: z.string().max(4096).optional(),
  /** Honeypot: stays empty for people. Any value is accepted here so the API can answer bots with a fake success. */
  hp: z.string().max(500).optional(),
});

export type LeadInput = z.input<typeof leadSchema>;

export const isEmail = (value: string) => z.string().email().safeParse(value.trim()).success;
