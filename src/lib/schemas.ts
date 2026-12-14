import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id.");

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password is too long.")
      .regex(/[A-Za-z]/, "Password must contain a letter.")
      .regex(/\d/, "Password must contain a number."),
    displayName: z.string().trim().min(1, "Display name is required.").max(80),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
    password: z.string().min(1, "Password is required.").max(128),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(128)
      .regex(/[A-Za-z]/, "Password must contain a letter.")
      .regex(/\d/, "Password must contain a number."),
  })
  .strict();

export const createVaultSchema = z
  .object({ name: z.string().trim().min(1, "Vault name is required.").max(80) })
  .strict();

export const createFolderSchema = z
  .object({
    vaultId: objectId,
    parentId: objectId.nullable().optional(),
    name: z.string().trim().min(1, "Folder name is required.").max(80),
  })
  .strict();

export const patchFolderSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    parentId: objectId.nullable().optional(),
  })
  .strict()
  .refine((v) => v.name !== undefined || v.parentId !== undefined, {
    message: "Nothing to update.",
  });

export const createNoteSchema = z
  .object({
    vaultId: objectId,
    folderId: objectId.nullable().optional(),
    title: z.string().trim().min(1, "Title is required.").max(160),
    body: z.string().max(100000).optional(),
  })
  .strict();

export const patchNoteSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    body: z.string().max(100000).optional(),
    folderId: objectId.nullable().optional(),
  })
  .strict()
  .refine((v) => v.title !== undefined || v.body !== undefined || v.folderId !== undefined, {
    message: "Nothing to update.",
  });

export const createTemplateSchema = z
  .object({
    vaultId: objectId,
    name: z.string().trim().min(1, "Template name is required.").max(80),
    body: z.string().max(20000).optional(),
    category: z.string().trim().max(40).optional(),
  })
  .strict();

export const patchTemplateSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    body: z.string().max(20000).optional(),
    category: z.string().trim().max(40).optional(),
  })
  .strict()
  .refine((v) => v.name !== undefined || v.body !== undefined || v.category !== undefined, {
    message: "Nothing to update.",
  });

export const useTemplateSchema = z
  .object({
    vaultId: objectId,
    title: z.string().trim().min(1).max(160).optional(),
    folderId: objectId.nullable().optional(),
    appendToNoteId: objectId.optional(),
  })
  .strict()
  .refine((v) => v.appendToNoteId === undefined || v.title === undefined, {
    message: "Provide either a new title or appendToNoteId, not both.",
  });

export const createCanvasSchema = z
  .object({
    vaultId: objectId,
    name: z.string().trim().min(1, "Canvas name is required.").max(80),
  })
  .strict();

export const canvasNodeInput = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  kind: z.enum(["note", "text"]),
  noteId: objectId.nullable().optional(),
  text: z.string().max(500).optional(),
  x: z.number().finite(),
  y: z.number().finite(),
  w: z.number().min(80).max(800).optional(),
  h: z.number().min(60).max(600).optional(),
});

export const canvasEdgeInput = z.object({
  fromNodeId: z.string().min(1).max(64),
  toNodeId: z.string().min(1).max(64),
  label: z.string().max(80).optional(),
});

export const patchCanvasSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    nodes: z.array(canvasNodeInput).max(200).optional(),
    edges: z.array(canvasEdgeInput).max(400).optional(),
  })
  .strict()
  .refine((v) => v.name !== undefined || v.nodes !== undefined || v.edges !== undefined, {
    message: "Nothing to update.",
  });

export const settingsSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    bio: z.string().trim().max(280).optional(),
    editorFontSize: z.number().int().min(12).max(22).optional(),
    defaultPreview: z.boolean().optional(),
    dailyFolder: z.string().trim().min(1).max(120).optional(),
  })
  .strict()
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "Nothing to update." });

export const dailyOpenSchema = z
  .object({
    vaultId: objectId,
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD.")
      .optional(),
  })
  .strict();

export const captureSchema = z
  .object({
    vaultId: objectId,
    text: z.string().trim().min(1, "Capture text is required.").max(2000),
  })
  .strict();

export const propertyValueSchema = z.union([
  z.string().max(500),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().max(200)).max(50),
]);

export const notePropertiesSchema = z
  .record(z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, "Property keys must be 1-40 letters, digits, _ or -."), propertyValueSchema)
  .refine((v) => Object.keys(v).length <= 50, { message: "A note can have at most 50 properties." });

export const patchPropertiesSchema = z
  .object({ properties: notePropertiesSchema })
  .strict();

export const searchQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  vaultId: objectId.optional(),
  tag: z.string().trim().max(60).optional(),
  property: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).max(10000).optional(),
});

export const graphQuerySchema = z.object({
  vaultId: objectId,
  tag: z.string().trim().max(60).optional(),
  focus: objectId.optional(),
});

export const dateParamSchema = z.object({
  vaultId: objectId,
  month: z.string().regex(/^\d{4}-\d{2}$/, "Month must be YYYY-MM.").optional(),
});
