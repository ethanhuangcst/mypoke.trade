import { z } from "zod";
import { conditionCodeSchema } from "./conditions";
import { leaveReasonCodeSchema } from "./leave-reasons";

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
  customImageUrl: z.string().trim().min(1).max(2048).nullable().optional(),
  valuation: ownedValuationSchema.optional(),
});

export const createWantedCopySchema = z.object({
  tcgdexCardId: z.string().trim().min(1).max(128),
  status: z.literal("wanted"),
});

export const createPreviouslyOwnedCopySchema = z.object({
  tcgdexCardId: z.string().trim().min(1).max(128),
  status: z.literal("previously_owned"),
  leaveReasonCode: leaveReasonCodeSchema,
  leaveNote: z.string().max(500).optional().nullable(),
});

export const createCopySchema = z.discriminatedUnion("status", [
  createOwnedCopySchema,
  createWantedCopySchema,
  createPreviouslyOwnedCopySchema,
]);

export type CreateOwnedCopyInput = z.infer<typeof createOwnedCopySchema>;
export type CreateWantedCopyInput = z.infer<typeof createWantedCopySchema>;
export type CreatePreviouslyOwnedCopyInput = z.infer<
  typeof createPreviouslyOwnedCopySchema
>;
export type CreateCopyInput = z.infer<typeof createCopySchema>;

export const leaveReasonBodySchema = z.object({
  leaveReasonCode: leaveReasonCodeSchema,
  leaveNote: z.string().max(500).optional().nullable(),
});

export const patchCopySchema = z.union([
  z.object({
    conditionCode: conditionCodeSchema,
    customImageUrl: z.string().trim().min(1).max(2048).nullable().optional(),
    valuation: ownedValuationSchema.optional(),
  }),
  leaveReasonBodySchema,
]);


export const listCopiesQuerySchema = z.object({
  status: z.enum(["owned", "wanted", "previously_owned"]).default("owned"),
  set: z.string().optional(),
  rarity: z.string().optional(),
  printLang: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
});

export const badgesQuerySchema = z.object({
  ids: z
    .string()
    .min(1)
    .transform((raw) =>
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 80),
    ),
});
