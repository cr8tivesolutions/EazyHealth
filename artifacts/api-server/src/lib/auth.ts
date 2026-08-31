import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireSessionSecret } from "./session-secret.js";
import { createHmac, timingSafeEqual } from "node:crypto";

const JWT_SECRET = requireSessionSecret(process.env["SESSION_SECRET"]);

export function credentialVersion(passwordHash: string): string {
  return createHmac("sha256", JWT_SECRET)
    .update("session-password-v1\0")
    .update(passwordHash)
    .digest("hex");
}

export function signToken(
  userId: number,
  role: string,
  passwordHash: string,
): string {
  return jwt.sign(
    { userId, role, credentialVersion: credentialVersion(passwordHash) },
    JWT_SECRET,
    { expiresIn: "7d", algorithm: "HS256" },
  );
}

export function verifyToken(
  token: string,
): { userId: number; role: string; credentialVersion: string } | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    if (
      typeof decoded === "string" ||
      !Number.isSafeInteger(decoded.userId) ||
      decoded.userId <= 0 ||
      typeof decoded.role !== "string" ||
      typeof decoded.credentialVersion !== "string" ||
      !/^[a-f0-9]{64}$/.test(decoded.credentialVersion)
    ) {
      return null;
    }
    return {
      userId: decoded.userId,
      role: decoded.role,
      credentialVersion: decoded.credentialVersion,
    };
  } catch {
    return null;
  }
}

declare global {
  namespace Express {
    interface Request {
      userId?: number;
      userRole?: string;
    }
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers["authorization"];
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, decoded.userId))
    .limit(1);
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  if (
    !timingSafeEqual(
      Buffer.from(decoded.credentialVersion, "hex"),
      Buffer.from(credentialVersion(user.passwordHash), "hex"),
    )
  ) {
    res
      .status(401)
      .json({ error: "Your password changed. Please sign in again." });
    return;
  }

  req.userId = user.id;
  req.userRole = user.role;
  next();
}

export function requireRole(
  ...roles: string[]
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  return async (req, res, next) => {
    await requireAuth(req, res, async () => {
      if (!req.userRole || !roles.includes(req.userRole)) {
        res.status(403).json({ error: "Insufficient permissions" });
        return;
      }
      next();
    });
  };
}

export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await requireRole("admin")(req, res, next);
}

export const requireDoctor = requireRole("doctor");
export const requirePharmacy = requireRole("pharmacy");
