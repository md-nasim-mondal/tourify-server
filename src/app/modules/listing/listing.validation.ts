import { z } from "zod";

const createListingValidation = z.object({
  body: z
    .object({
      title: z.string({ error: "Title is required" }).min(3).max(160),
      description: z
        .string({ error: "Description is required" })
        .min(10)
        .max(5000),
      location: z.string({ error: "Location is required" }).min(2).max(160),
      latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
      longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
      price: z.coerce.number().positive("Price must be greater than 0"),
      duration: z.union([z.string().min(1), z.number().positive()]).optional(),
      maxGroupSize: z.coerce
        .number()
        .int()
        .positive("Max group size must be at least 1")
        .max(100)
        .optional(),
      category: z.union([z.string(), z.array(z.string())]).optional(),
      languages: z.union([z.string(), z.array(z.string())]).optional(),
      language: z.union([z.string(), z.array(z.string())]).optional(),
      meetingPoint: z.string().max(255).optional(),
    })
    .strict(),
});

const updateListingValidation = z.object({
  body: z
    .object({
      title: z.string().min(3).max(160).optional(),
      description: z.string().min(10).max(5000).optional(),
      location: z.string().min(2).max(160).optional(),
      latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
      longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
      price: z.coerce
        .number()
        .positive("Price must be greater than 0")
        .optional(),
      duration: z.union([z.string().min(1), z.number().positive()]).optional(),
      maxGroupSize: z.coerce
        .number()
        .int()
        .positive()
        .max(100)
        .optional(),
      category: z.union([z.string(), z.array(z.string())]).optional(),
      languages: z.union([z.string(), z.array(z.string())]).optional(),
      language: z.union([z.string(), z.array(z.string())]).optional(),
      meetingPoint: z.string().max(255).optional(),
      keptImages: z.union([z.string(), z.array(z.string())]).optional(),
    })
    .strict(),
});

const updateListingStatusValidation = z.object({
  body: z
    .object({
      status: z.enum(["ACTIVE", "BLOCKED"]),
    })
    .strict(),
});

export const ListingValidation = {
  createListingValidation,
  updateListingValidation,
  updateListingStatusValidation,
};
