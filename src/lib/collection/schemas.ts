import { z } from "zod";
import { conditionCodeSchema } from "./conditions";

export const copyStatusSchema = z.enum([
  "owned",
  "previously_owned",
  "wanted",
]);

export const ownedValuationSchema = z.object({
  valueUsd: z.number().nonnegative(),
  summary: z.string().min(1),
  sources: z.unknown(),
  disclaimerKey: z.literal("agent.disclaimer.valuation").optional(),
});

export const createOwnedCopySchema = z.object({
  tcgdexCardId: z.string().trim().min(1).max(128),
  status: z.literal("owned"),
  conditionCode: conditionCodeSchema,
  valuation: ownedValuationSchema.optional(),
});

export const createWantedCopySchema = z.object({
  tcgdexCardId: z.string().trim().min(1).max(128),
  status: z.literal("wanted"),
});

export const createCopySchema = z.discriminatedUnion("status", [
  createOwnedCopySchema,
  createWantedCopySchema,
]);

export type CreateOwnedCopyInput = z.infer<typeof createOwnedCopySchema>;
export type CreateWantedCopyInput = z.infer<typeof createWantedCopySchema>;
export type CreateCopyInput = z.infer<typeof createCopySchema>;

export const listCopiesQuerySchema = z.object({
  status: z.enum(["owned", "wanted"]).default("owned"),
  set: z.string().optional(),
  rarity: z.string().optional(),
  printLang: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
});
