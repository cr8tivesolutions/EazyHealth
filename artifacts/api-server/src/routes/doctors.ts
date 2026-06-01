import { Router } from "express";
import { db, doctorsTable } from "@workspace/db";
import { eq, and, asc } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  const specialty = typeof req.query["specialty"] === "string" ? req.query["specialty"] : undefined;

  const conditions = [eq(doctorsTable.isActive, true)];
  if (specialty) {
    conditions.push(eq(doctorsTable.specialty, specialty));
  }

  const doctors = await db
    .select()
    .from(doctorsTable)
    .where(and(...conditions))
    .orderBy(asc(doctorsTable.name));

  res.json(doctors.map(formatDoctor));
});

router.get("/:id", async (req, res) => {
  const id = parseInt(req.params["id"]!);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid doctor ID" });
    return;
  }

  const [doctor] = await db.select().from(doctorsTable).where(eq(doctorsTable.id, id)).limit(1);

  if (!doctor) {
    res.status(404).json({ error: "Doctor not found" });
    return;
  }

  res.json(formatDoctor(doctor));
});

export function formatDoctor(doctor: typeof doctorsTable.$inferSelect) {
  return {
    id: doctor.id,
    userId: doctor.userId,
    name: doctor.name,
    specialty: doctor.specialty,
    bio: doctor.bio,
    photoUrl: doctor.photoUrl,
    yearsExperience: doctor.yearsExperience,
    consultationFee: doctor.consultationFee,
    languages: doctor.languages,
    availableDays: doctor.availableDays,
    isActive: doctor.isActive,
  };
}

export default router;
