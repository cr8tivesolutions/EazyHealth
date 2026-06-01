import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export type DoctorFields = {
  name?: string;
  specialty?: string;
  bio?: string;
  photoUrl?: string | null;
  yearsExperience?: number;
  consultationFee?: number;
  languages?: string[];
  availableDays?: string[];
  userId?: number | null;
  isActive?: boolean;
};

export type PharmacyFields = {
  name?: string;
  city?: string;
  state?: string;
  address?: string;
  phone?: string | null;
  openHours?: string | null;
  isOpen24h?: boolean;
  userId?: number | null;
  isActive?: boolean;
};

export type ProviderInput =
  | { kind: "doctor"; mode: "create" | "update"; fields: DoctorFields }
  | { kind: "pharmacy"; mode: "create" | "update"; fields: PharmacyFields };

export type ProviderResult =
  | { ok: true; normalized: DoctorFields | PharmacyFields }
  | { ok: false; reason: string; status: number };

/**
 * ProviderAgent validates and normalizes doctor / pharmacy provider records for
 * admin CRUD and pharmacy self-service edits. It enforces required-on-create
 * fields, trims text, and verifies that any assigned login user exists and
 * carries the matching provider role.
 */
export class ProviderAgent {
  static async run(input: ProviderInput): Promise<ProviderResult> {
    if (input.fields.userId !== undefined && input.fields.userId !== null) {
      const expectedRole = input.kind === "doctor" ? "doctor" : "pharmacy";
      const [user] = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.id, input.fields.userId))
        .limit(1);
      if (!user) {
        return { ok: false, reason: "Assigned user not found", status: 400 };
      }
      if (user.role !== expectedRole) {
        return {
          ok: false,
          reason: `Assigned user must have the ${expectedRole} role`,
          status: 400,
        };
      }
    }

    if (input.kind === "doctor") {
      return ProviderAgent.validateDoctor(input.mode, input.fields);
    }
    return ProviderAgent.validatePharmacy(input.mode, input.fields);
  }

  private static validateDoctor(
    mode: "create" | "update",
    fields: DoctorFields,
  ): ProviderResult {
    const normalized: DoctorFields = { ...fields };

    if (fields.name !== undefined) normalized.name = fields.name.trim();
    if (fields.specialty !== undefined) normalized.specialty = fields.specialty.trim();
    if (fields.bio !== undefined) normalized.bio = fields.bio.trim();

    if (mode === "create") {
      if (!normalized.name) return { ok: false, reason: "Name is required", status: 400 };
      if (!normalized.specialty)
        return { ok: false, reason: "Specialty is required", status: 400 };
      if (!normalized.bio) return { ok: false, reason: "Bio is required", status: 400 };
    }

    if (
      normalized.yearsExperience !== undefined &&
      (normalized.yearsExperience < 0 || !Number.isFinite(normalized.yearsExperience))
    ) {
      return { ok: false, reason: "Years of experience must be a positive number", status: 400 };
    }
    if (
      normalized.consultationFee !== undefined &&
      (normalized.consultationFee < 0 || !Number.isFinite(normalized.consultationFee))
    ) {
      return { ok: false, reason: "Consultation fee must be a positive number", status: 400 };
    }

    return { ok: true, normalized };
  }

  private static validatePharmacy(
    mode: "create" | "update",
    fields: PharmacyFields,
  ): ProviderResult {
    const normalized: PharmacyFields = { ...fields };

    if (fields.name !== undefined) normalized.name = fields.name.trim();
    if (fields.city !== undefined) normalized.city = fields.city.trim();
    if (fields.state !== undefined) normalized.state = fields.state.trim();
    if (fields.address !== undefined) normalized.address = fields.address.trim();

    if (mode === "create") {
      if (!normalized.name) return { ok: false, reason: "Name is required", status: 400 };
      if (!normalized.city) return { ok: false, reason: "City is required", status: 400 };
      if (!normalized.state) return { ok: false, reason: "State is required", status: 400 };
      if (!normalized.address) return { ok: false, reason: "Address is required", status: 400 };
    } else {
      if (normalized.address !== undefined && !normalized.address) {
        return { ok: false, reason: "Address cannot be empty", status: 400 };
      }
    }

    return { ok: true, normalized };
  }
}
