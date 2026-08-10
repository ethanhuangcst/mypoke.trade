import { sql } from "drizzle-orm";
import {
  customType,
  doublePrecision,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const experienceLevelEnum = pgEnum("experience_level", [
  "novice",
  "intermediate",
  "veteran",
]);

export const copyStatusEnum = pgEnum("copy_status", [
  "owned",
  "previously_owned",
  "wanted",
]);

export const conditionCodeEnum = pgEnum("condition_code", [
  "NM",
  "LP",
  "MP",
  "HP",
  "DMG",
]);

export const leaveReasonEnum = pgEnum("leave_reason_code", [
  "sold",
  "lost",
  "other",
]);

export const valuationStatusEnum = pgEnum("valuation_status", [
  "ok",
  "unavailable",
  "error",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  avatarData: bytea("avatar_data"),
  avatarContentType: text("avatar_content_type"),
  experienceLevel: experienceLevelEnum("experience_level"),
  preferredLocale: text("preferred_locale"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("password_reset_tokens_user_id_idx").on(t.userId),
    index("password_reset_tokens_token_hash_idx").on(t.tokenHash),
  ],
);

export const cardCopies = pgTable(
  "card_copies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tcgdexCardId: text("tcgdex_card_id").notNull(),
    status: copyStatusEnum("status").notNull(),
    conditionCode: conditionCodeEnum("condition_code"),
    customImageUrl: text("custom_image_url"),
    leaveReasonCode: leaveReasonEnum("leave_reason_code"),
    leaveNote: text("leave_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("card_copies_user_id_idx").on(t.userId),
    index("card_copies_user_status_idx").on(t.userId, t.status),
    uniqueIndex("card_copies_wanted_uniq")
      .on(t.userId, t.tcgdexCardId)
      .where(sql`${t.status} = 'wanted'`),
    uniqueIndex("card_copies_previous_uniq")
      .on(t.userId, t.tcgdexCardId)
      .where(sql`${t.status} = 'previously_owned'`),
  ],
);

export const valuations = pgTable(
  "valuations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    copyId: uuid("copy_id")
      .notNull()
      .references(() => cardCopies.id, { onDelete: "cascade" }),
    amountUsd: doublePrecision("amount_usd").notNull(),
    currency: text("currency").notNull().default("USD"),
    summary: text("summary").notNull(),
    sourcesJson: jsonb("sources_json").notNull(),
    status: valuationStatusEnum("status").notNull().default("ok"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("valuations_copy_id_idx").on(t.copyId)],
);

export type UserRow = typeof users.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
export type CardCopyRow = typeof cardCopies.$inferSelect;
export type ValuationRow = typeof valuations.$inferSelect;
export type PasswordResetTokenRow = typeof passwordResetTokens.$inferSelect;
