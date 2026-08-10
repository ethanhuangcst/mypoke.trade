import { z } from "zod";
import type { TcgdexPrintLang } from "./langs";

export const cardBriefSchema = z.object({
  id: z.string(),
  localId: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  image: z.string().optional(),
  rarity: z.string().optional(),
});

export const setBriefSchema = z.object({
  id: z.string(),
  name: z.string(),
  logo: z.string().optional(),
  cardCount: z
    .object({
      official: z.number().optional(),
      total: z.number().optional(),
    })
    .optional(),
});

export const cardDetailSchema = z.object({
  id: z.string(),
  localId: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  image: z.string().optional(),
  rarity: z.string().optional(),
  category: z.string().optional(),
  illustrator: z.string().optional(),
  description: z.string().optional(),
  hp: z.number().optional(),
  types: z.array(z.string()).optional(),
  set: z
    .object({
      id: z.string(),
      name: z.string(),
      logo: z.string().optional(),
      cardCount: z
        .object({
          official: z.number().optional(),
          total: z.number().optional(),
        })
        .optional(),
    })
    .optional(),
  variants_detailed: z
    .array(
      z.object({
        pricing: z
          .object({
            tcgplayer: z
              .object({
                unit: z.string().optional(),
                updated: z.string().optional(),
                holofoil: z
                  .object({
                    marketPrice: z.number().optional(),
                    midPrice: z.number().optional(),
                    lowPrice: z.number().optional(),
                  })
                  .optional(),
                normal: z
                  .object({
                    marketPrice: z.number().optional(),
                    midPrice: z.number().optional(),
                    lowPrice: z.number().optional(),
                  })
                  .optional(),
                reverseHolofoil: z
                  .object({
                    marketPrice: z.number().optional(),
                    midPrice: z.number().optional(),
                    lowPrice: z.number().optional(),
                  })
                  .optional(),
              })
              .nullable()
              .optional(),
          })
          .nullable()
          .optional(),
      }),
    )
    .optional(),
  /** Some TCGdex payloads expose TCGPlayer prices at the top level. */
  pricing: z
    .object({
      tcgplayer: z
        .object({
          unit: z.string().optional(),
          updated: z.string().optional(),
          holofoil: z
            .object({
              marketPrice: z.number().optional(),
              midPrice: z.number().optional(),
              lowPrice: z.number().optional(),
            })
            .optional(),
          normal: z
            .object({
              marketPrice: z.number().optional(),
              midPrice: z.number().optional(),
              lowPrice: z.number().optional(),
            })
            .optional(),
          reverseHolofoil: z
            .object({
              marketPrice: z.number().optional(),
              midPrice: z.number().optional(),
              lowPrice: z.number().optional(),
            })
            .optional(),
        })
        .nullable()
        .optional(),
    })
    .optional(),
});

export type CardBrief = z.infer<typeof cardBriefSchema>;
export type SetBrief = z.infer<typeof setBriefSchema>;
export type CardDetail = z.infer<typeof cardDetailSchema>;

export type CardListItemDto = {
  /** Stable ref: English bare id, or `zh-tw.{tcgdexId}` for Traditional Chinese prints */
  id: string;
  name: string;
  localId: string;
  setId?: string;
  setName?: string;
  imageUrl?: string;
  rarity?: string;
  priceUsd: number | null;
  printLanguage: TcgdexPrintLang;
  /** Official set size when known (from detail enrich); used for `localId/total` on tiles. */
  setCardCountOfficial?: number;
  /** Where the displayed price comes from. M10 only sets "tcgdex"; M11 will set "ai". */
  priceSource?: "tcgdex" | "ai";
};

export type CardDetailDto = CardListItemDto & {
  description?: string;
  category?: string;
  illustrator?: string;
  hp?: number;
  types?: string[];
  priceUpdatedAt: string | null;
  setCardCountOfficial?: number;
};
