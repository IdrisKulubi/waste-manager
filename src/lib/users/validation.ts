import { z } from "zod"
import { APP_ROLES, isSiteBound } from "@/lib/auth/roles"
import { normalizePhone, normalizeUsername, USERNAME_RE } from "@/lib/auth/credentials"

/** Shared by the user forms (client) and the server actions (server). */

const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()

export const userFieldsSchema = z.object({
  username: z
    .string()
    .transform(normalizeUsername)
    .refine((v) => USERNAME_RE.test(v), {
      message: "3–32 characters: letters, numbers, dot, dash or underscore. Start with a letter or number.",
    }),
  fullName: z.string().trim().min(2, "Enter the person's full name.").max(120),
  phone: optionalText.transform((v, ctx) => {
    if (!v) return null
    const phone = normalizePhone(v)
    if (!phone) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a phone number like 0712 345 678." })
      return z.NEVER
    }
    return phone
  }),
  email: optionalText.transform((v, ctx) => {
    if (!v) return null
    const email = v.toLowerCase()
    if (!z.string().email().safeParse(email).success) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid email address, or leave it empty." })
      return z.NEVER
    }
    return email
  }),
  role: z.enum(APP_ROLES, { errorMap: () => ({ message: "Choose a role." }) }),
  siteId: optionalText,
})
  // ADM-03: site-bound roles have exactly one site; the others have none.
  .superRefine((v, ctx) => {
    if (isSiteBound(v.role) && !v.siteId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["siteId"], message: "Choose the site this person works at." })
    }
  })
  .transform((v) => ({ ...v, siteId: isSiteBound(v.role) ? (v.siteId ?? null) : null }))

export type UserFields = z.infer<typeof userFieldsSchema>

/** Form state returned by the user server actions. */
export interface UserFormState {
  ok: boolean
  message?: string
  fieldErrors?: Partial<Record<keyof UserFields | "form", string>>
  /** Shown once to the administrator after create / reset. */
  temporaryPassword?: string
  values?: Record<string, string>
}

export function fieldErrorsOf(error: z.ZodError): UserFormState["fieldErrors"] {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form")
    if (!out[key]) out[key] = issue.message
  }
  return out
}

export function formValues(formData: FormData, keys: readonly string[]): Record<string, string> {
  return Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]))
}
