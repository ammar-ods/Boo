import { z } from "zod";

export const inquirySchema = z.object({
  productSlug: z.string().min(1).max(80),
  productName: z.string().min(1).max(160),
  customerName: z.string().min(2, "Please tell us your name").max(80),
  customerEmail: z
    .string()
    .max(120)
    .email("Enter a valid email")
    .or(z.literal(""))
    .optional(),
  customerPhone: z.string().min(8, "WhatsApp number helps us reply faster").max(20),
  material: z.string().max(80).optional().or(z.literal("")),
  quantity: z.number().int().min(1).max(500),
  notes: z.string().max(1000).optional().or(z.literal("")),
});

export type InquiryInput = z.infer<typeof inquirySchema>;

export const inquiryStatusSchema = z.enum([
  "pending",
  "quoted",
  "fulfilled",
  "cancelled",
]);

export type InquiryStatus = z.infer<typeof inquiryStatusSchema>;
