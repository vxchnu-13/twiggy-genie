import { z } from "zod";

export const Profile = z.object({
  diet: z.enum(["veg", "nonveg", "jain", "eggetarian"]),
  allergens: z.array(z.string().trim().toLowerCase().min(1)).default([]),
  budget: z.number().int().positive().default(500),
  address: z.string().default(""),
  city: z.string().default(""),
  lat: z.number().min(-90).max(90).nullable().default(null),
  lng: z.number().min(-180).max(180).nullable().default(null),
});

export const Credentials = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
});
