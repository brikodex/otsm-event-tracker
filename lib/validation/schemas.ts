import { z } from "zod";
import { COUNTRIES } from "@/lib/options";

const VALID_COUNTRY_CODES = new Set(COUNTRIES.map((c) => c.code));

export const ProfileIdSchema = z.enum([
  "tourism_professional",
  "economic_operator",
  "institution",
  "partner",
  "student",
  "visitor",
  "other",
]);

export const RegistrationTypeSchema = z.enum(["individual", "group"]);

const OptionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maximum ${max} caractères`)
    .optional()
    .default("");

const OptionalEmailSchema = z
  .string()
  .trim()
  .max(160, "Adresse e-mail trop longue")
  .refine(
    (val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
    "Adresse e-mail invalide",
  )
  .optional()
  .default("");

export const RepresentativeSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Veuillez saisir votre nom et prénom")
    .max(120, "Nom trop long (120 caractères max)"),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine((code) => VALID_COUNTRY_CODES.has(code), "Pays invalide"),
  profile: ProfileIdSchema,
  organization: OptionalTrimmedString(160),
  phone: OptionalTrimmedString(40),
  email: OptionalEmailSchema,
});

export const StoredRepresentativeSchema = z.object({
  fullName: z.string().min(1),
  country: z.string().min(2),
  profile: ProfileIdSchema,
  organization: z.string(),
  phone: z.string(),
  email: z.string(),
});

export const CompanionInputSchema = z.object({
  fullName: OptionalTrimmedString(120),
  profile: z.union([ProfileIdSchema, z.literal("")]).optional().default(""),
});

export const CreateRegistrationInputSchema = z
  .object({
    idempotencyKey: z
      .string()
      .trim()
      .min(8)
      .max(128)
      .optional(),
    type: RegistrationTypeSchema,
    representative: RepresentativeSchema,
    companionsCount: z.number().int().min(0).max(500).optional().default(0),
    companions: z.array(CompanionInputSchema).max(500).optional().default([]),
    marketingConsent: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.type === "individual" && data.companionsCount > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["companionsCount"],
        message: "Une inscription individuelle ne comporte pas d'accompagnateur.",
      });
    }
    if (data.type === "group" && data.companionsCount < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["companionsCount"],
        message: "Un groupe doit comporter au moins 1 accompagnateur.",
      });
    }
  });

export const RegistrationRecordSchema = z.object({
  id: z.string().min(1),
  idempotencyKey: z.string().optional(),
  type: RegistrationTypeSchema,
  registeredAt: z.string().min(1),
  visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  representative: StoredRepresentativeSchema,
  companions: z.array(
    z.object({
      fullName: z.string(),
      profile: z.union([ProfileIdSchema, z.literal("")]),
    }),
  ),
  companionsCount: z.number().int().min(0),
  totalPeople: z.number().int().min(1),
  marketingConsent: z.boolean().optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().nullable(),
});

export const RegistrationsFileSchema = z.object({
  version: z.number().int().positive(),
  registrations: z.array(RegistrationRecordSchema),
});

export const AdminPatchRegistrationSchema = z
  .object({
    type: RegistrationTypeSchema.optional(),
    visitDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format de date invalide (AAAA-MM-JJ)")
      .optional(),
    representative: RepresentativeSchema.partial().optional(),
    companionsCount: z.number().int().min(0).max(500).optional(),
    companions: z.array(CompanionInputSchema).max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "Aucune modification fournie");

export const EventConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).max(200),
  organization: z.string().min(2).max(200),
  location: z.string().min(2).max(200),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timezone: z.string().min(2),
  status: z.enum(["active", "upcoming", "closed"]),
});

export const AdminUserSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(3).max(64),
  fullName: z.string().min(2).max(120),
  role: z.enum(["super_admin", "admin"]),
  passwordHash: z.string().min(10),
  active: z.boolean(),
  createdAt: z.string().min(1),
  updatedAt: z.string().nullable(),
});

export const AdminsFileSchema = z.object({
  version: z.number().int().positive(),
  admins: z.array(AdminUserSchema),
});

export const SettingsFileSchema = z.object({
  version: z.number().int().positive(),
  wifiSsid: z.string().min(1).max(64),
  wifiSecurity: z.enum(["WPA", "nopass"]),
  wifiPassword: z.string().max(128),
  serverPort: z.number().int().min(1).max(65535),
  configuredIp: z.string().max(64),
  publicUrl: z.string().max(256).optional(),
  sessionHours: z.number().int().min(1).max(168),
  sessionSecret: z.string().min(16),
  retentionDays: z.number().int().min(7).max(3650),
  lastAutoBackupAt: z.string().nullable(),
});

export const AuditLogEntrySchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().min(1),
  actorId: z.string().min(1),
  actorUsername: z.string().min(1),
  action: z.enum([
    "ADMIN_LOGIN",
    "ADMIN_LOGOUT",
    "ADMIN_CREATED",
    "ADMIN_UPDATED",
    "REGISTRATION_CREATED_ADMIN",
    "REGISTRATION_UPDATED",
    "REGISTRATION_DELETED",
    "BACKUP_CREATED",
    "BACKUP_RESTORED",
    "REGISTRATIONS_MERGED",
    "SETTINGS_UPDATED",
    "EVENT_UPDATED",
    "EXPORT_DOWNLOADED",
  ]),
  targetId: z.string().optional(),
  details: z.string(),
});

export const AuditLogFileSchema = z.object({
  version: z.number().int().positive(),
  entries: z.array(AuditLogEntrySchema),
});

export const LoginInputSchema = z.object({
  username: z.string().trim().min(1, "Identifiant requis").max(64),
  password: z.string().min(1, "Mot de passe requis").max(128),
});

export const UpdateSettingsInputSchema = z.object({
  wifiSsid: z.string().trim().min(1).max(64).optional(),
  wifiSecurity: z.enum(["WPA", "nopass"]).optional(),
  wifiPassword: z.string().max(128).optional(),
  serverPort: z.number().int().min(1).max(65535).optional(),
  configuredIp: z.string().trim().max(64).optional(),
  publicUrl: z.string().trim().max(256).optional(),
  sessionHours: z.number().int().min(1).max(168).optional(),
  retentionDays: z.number().int().min(7).max(3650).optional(),
});

export const CreateAdminInputSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Minimum 3 caractères")
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, "Caractères autorisés : lettres, chiffres, ., _, -"),
  fullName: z.string().trim().min(2, "Nom complet requis").max(120),
  role: z.enum(["super_admin", "admin"]),
  password: z.string().min(8, "Minimum 8 caractères").max(128),
});
