import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { signToken, requireAuth } from "../lib/auth.js";
import {
  RegisterBody,
  LoginBody,
  ForgotPasswordBody,
  ResetPasswordBody,
} from "@workspace/api-zod";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";
import {
  RESET_PREVIEW_ACKNOWLEDGEMENT,
  RESET_UNAVAILABLE,
} from "../lib/password-reset-delivery.js";
import { passwordResetLimit } from "../lib/password-reset-limits.js";
import { setTimeout as delay } from "node:timers/promises";
import { logger } from "../lib/logger.js";

const router = Router();

router.use(["/forgot-password", "/reset-password"], (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.post("/register", async (req, res) => {
  const parsed = RegisterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { name, email, password, phone } = parsed.data;

  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);
  if (existing.length > 0) {
    res.status(400).json({ error: "Email already registered" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const [user] = await db
    .insert(usersTable)
    .values({
      name,
      email,
      passwordHash,
      phone: phone ?? null,
      role: "patient",
    })
    .returning();

  if (!user) {
    res.status(500).json({ error: "Failed to create user" });
    return;
  }

  const token = signToken(user.id, user.role, user.passwordHash);

  res.status(201).json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      createdAt: user.createdAt,
    },
    token,
  });
});

router.post("/login", async (req, res) => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { email, password } = parsed.data;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);
  if (!user) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const token = signToken(user.id, user.role, user.passwordHash);

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      createdAt: user.createdAt,
    },
    token,
  });
});

router.post(
  "/forgot-password",
  passwordResetLimit("request"),
  async (req, res) => {
    const parsed = ForgotPasswordBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const started = performance.now();
    let result;
    try {
      result = await OrchestratorService.runPasswordResetRequestWorkflow({
        email: parsed.data.email,
      });
    } catch {
      logger.error("Password recovery request could not be completed.");
      result = { ok: false, status: 503, reason: RESET_UNAVAILABLE } as const;
    }
    // Avoid the immediate unknown-account return that exposes registration by timing.
    await delay(Math.max(0, 300 - (performance.now() - started)));

    if (!result.ok) {
      res.status(result.status).json({ error: result.reason });
      return;
    }

    res.json({ message: RESET_PREVIEW_ACKNOWLEDGEMENT });
  },
);

router.post(
  "/reset-password",
  passwordResetLimit("confirm"),
  async (req, res) => {
    const parsed = ResetPasswordBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    let result;
    try {
      result = await OrchestratorService.runPasswordResetConfirmWorkflow({
        token: parsed.data.token,
        password: parsed.data.password,
      });
    } catch {
      logger.error("Password recovery confirmation could not be completed.");
      res
        .status(503)
        .json({
          error:
            "Password recovery could not be completed. Please try again in a moment.",
        });
      return;
    }

    if (!result.ok) {
      res.status(result.status).json({ error: result.reason });
      return;
    }

    res.json({ message: "Your password has been reset. You can now log in." });
  },
);

router.post("/logout", (_req, res) => {
  res.json({ message: "Logged out successfully" });
});

router.get("/me", requireAuth, async (req, res) => {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.userId!))
    .limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  });
});

export default router;
