import { z } from "zod";
import { MIN_PASSWORD_LENGTH } from "./constants";

export const experienceLevelSchema = z.enum([
  "novice",
  "intermediate",
  "veteran",
]);

export const registerBodySchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(200),
  experienceLevel: experienceLevelSchema.optional().nullable(),
});

export const loginBodySchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});

export const resetRequestBodySchema = z.object({
  email: z.string().trim().email().max(254),
});

export const resetConfirmBodySchema = z.object({
  token: z.string().min(1).max(200),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(200),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
export type ResetRequestBody = z.infer<typeof resetRequestBodySchema>;
export type ResetConfirmBody = z.infer<typeof resetConfirmBodySchema>;
