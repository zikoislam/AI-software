import { z } from "zod";

const isoDateString = (field: string) =>
  z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: `${field} must be a valid ISO-8601 date string`,
  });

const MAX_RANGE_DAYS = 366;

export const ExecutiveKpiQuerySchema = z
  .object({
    dateFrom: isoDateString("dateFrom"),
    dateTo: isoDateString("dateTo"),
  })
  .superRefine((data, ctx) => {
    const from = new Date(data.dateFrom).getTime();
    const to = new Date(data.dateTo).getTime();
    if (from > to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateFrom"],
        message: "dateFrom must be less than or equal to dateTo",
      });
    }
    const diffDays = (to - from) / (24 * 3600 * 1000);
    if (diffDays > MAX_RANGE_DAYS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateTo"],
        message: `Date range cannot exceed ${MAX_RANGE_DAYS} days`,
      });
    }
  });

export const RemittanceAuditQuerySchema = z
  .object({
    dateFrom: isoDateString("dateFrom").optional(),
    dateTo: isoDateString("dateTo").optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(200).default(50),
    courierName: z.enum(["STEADFAST", "PATHAO", "REDX"]).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.dateFrom && data.dateTo) {
      const from = new Date(data.dateFrom).getTime();
      const to = new Date(data.dateTo).getTime();
      if (from > to) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["dateFrom"],
          message: "dateFrom must be less than or equal to dateTo",
        });
      }
      const diffDays = (to - from) / (24 * 3600 * 1000);
      if (diffDays > MAX_RANGE_DAYS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["dateTo"],
          message: `Date range cannot exceed ${MAX_RANGE_DAYS} days`,
        });
      }
    }
  });

export const TotalReportingQuerySchema = z
  .object({
    dateFrom: isoDateString("dateFrom"),
    dateTo: isoDateString("dateTo"),
  })
  .superRefine((data, ctx) => {
    const from = new Date(data.dateFrom).getTime();
    const to = new Date(data.dateTo).getTime();
    if (from > to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateFrom"],
        message: "dateFrom must be less than or equal to dateTo",
      });
    }
    const diffDays = (to - from) / (24 * 3600 * 1000);
    if (diffDays > MAX_RANGE_DAYS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateTo"],
        message: `Date range cannot exceed ${MAX_RANGE_DAYS} days`,
      });
    }
  });

