import z from "zod";
import { OverviewPeriod } from "./overview";

export const overviewQuerySchema = z
  .object({
    period: z.enum(OverviewPeriod),
    year: z.coerce.number().int().min(2000).max(2100),
    month: z.coerce.number().int().min(1).max(12).optional(),
    quarter: z.coerce.number().int().min(1).max(4).optional(),
  })
  .refine(
    (query) => query.period !== OverviewPeriod.MONTH || query.month !== undefined,
    { message: "Le mois est requis pour la vue par mois.", path: ["month"] },
  )
  .refine(
    (query) =>
      query.period !== OverviewPeriod.QUARTER || query.quarter !== undefined,
    {
      message: "Le trimestre est requis pour la vue par trimestre.",
      path: ["quarter"],
    },
  );

export type OverviewQueryDto = z.infer<typeof overviewQuerySchema>;
