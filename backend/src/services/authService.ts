import bcrypt from "bcrypt";
import { User, IUser, UserRole } from "../models/User";
import { Session } from "../models/Session";
import { generateToken, hashToken } from "../utils/crypto";
import { env } from "../config/env";
import { AuthenticationError, ConflictError } from "../utils/errors";

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionTokens {
  sessionToken: string;
  csrfToken: string;
}

// ─── Shared session creation ────────────────────────────────────────────────

async function createSession(userId: string): Promise<SessionTokens> {
  const sessionToken = generateToken();
  const csrfToken = generateToken();

  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + env.SESSION_TTL_HOURS);

  await Session.create({
    userId,
    tokenHash: hashToken(sessionToken),
    csrfTokenHash: hashToken(csrfToken),
    expiresAt,
  });

  return { sessionToken, csrfToken };
}

// ─── Login ──────────────────────────────────────────────────────────────────

export async function loginUser(
  email: string,
  password: string,
  previousSessionToken?: string
): Promise<{ user: IUser; tokens: SessionTokens }> {
  const normalizedEmail = email.toLowerCase().trim();

  // Reject oversized passwords beyond bcrypt 72-byte limit cleanly
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new AuthenticationError("Invalid email or password");
  }

  const user = await User.findOne({ email: normalizedEmail, isActive: true }).select(
    "+passwordHash"
  );
  if (!user) {
    throw new AuthenticationError("Invalid email or password");
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    throw new AuthenticationError("Invalid email or password");
  }

  // Rotate / invalidate previous session if present
  if (previousSessionToken) {
    await Session.deleteOne({ tokenHash: hashToken(previousSessionToken) });
  }

  const tokens = await createSession(user._id.toString());

  return { user, tokens };
}

// ─── Register ───────────────────────────────────────────────────────────────

export async function registerUser(
  name: string,
  email: string,
  password: string,
  role: UserRole
): Promise<{ user: IUser; tokens: SessionTokens }> {
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await hashPassword(password);

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    isActive: true,
  });

  // Auto-login: issue a session immediately after registration
  const tokens = await createSession(user._id.toString());

  return { user, tokens };
}

// ─── Logout ─────────────────────────────────────────────────────────────────

export async function logoutUser(sessionToken: string): Promise<void> {
  const tokenHash = hashToken(sessionToken);
  await Session.deleteOne({ tokenHash });
}

// ─── CSRF token refresh ─────────────────────────────────────────────────────

export async function getCsrfToken(sessionToken: string): Promise<string> {
  const tokenHash = hashToken(sessionToken);
  const session = await Session.findOne({
    tokenHash,
    expiresAt: { $gt: new Date() },
  });

  if (!session) {
    throw new AuthenticationError("Session expired or invalid");
  }

  const csrfToken = generateToken();
  session.csrfTokenHash = hashToken(csrfToken);
  await session.save();

  return csrfToken;
}
