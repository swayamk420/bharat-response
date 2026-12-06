import { z } from "zod";

export const reportInputSchema = z.object({
  originalMessage: z.string().min(1, "Message is required"),
  detectedLanguage: z.enum(["English", "Hindi", "Romanized Hindi", "Bengali", "Romanized Bengali", "Mixed", "Unknown"]),
  incidentType: z.string().nullable(),
  location: z.string().nullable(),
  affectedPeople: z.union([
    z.number().int("Must be an integer").min(0, "Cannot be negative"),
    z.string().transform(val => val === "" ? null : parseInt(val, 10)).pipe(
      z.union([z.number().int().min(0), z.null()])
    ),
    z.null()
  ]),
  injuredPeople: z.union([
    z.number().int("Must be an integer").min(0, "Cannot be negative"),
    z.string().transform(val => val === "" ? null : parseInt(val, 10)).pipe(
      z.union([z.number().int().min(0), z.null()])
    ),
    z.null()
  ]),
  trappedPeople: z.union([
    z.number().int("Must be an integer").min(0, "Cannot be negative"),
    z.string().transform(val => val === "" ? null : parseInt(val, 10)).pipe(
      z.union([z.number().int().min(0), z.null()])
    ),
    z.null()
  ]),
  requiredResources: z.array(z.string()),
  priority: z.enum(["critical", "high", "medium", "low"]),
  status: z.enum(["awaiting_verification", "verified", "rejected"]),
  confidenceScore: z.number().min(0).max(1),
  isSimulated: z.boolean()
});

export const editReportSchema = z.object({
  incidentType: z.string().nullable(),
  location: z.string().nullable(),
  affectedPeople: z.union([
    z.number().int("Must be an integer").min(0, "Cannot be negative"),
    z.string().transform(val => val === "" ? null : parseInt(val, 10)).pipe(
      z.union([z.number().int().min(0), z.null()])
    ),
    z.null()
  ]),
  trappedPeople: z.union([
    z.number().int("Must be an integer").min(0, "Cannot be negative"),
    z.string().transform(val => val === "" ? null : parseInt(val, 10)).pipe(
      z.union([z.number().int().min(0), z.null()])
    ),
    z.null()
  ]),
  priority: z.enum(["critical", "high", "medium", "low"]),
  requiredResources: z.array(z.string())
});
