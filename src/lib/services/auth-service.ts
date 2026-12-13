import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { ApiError } from "@/lib/api";
import { publish } from "@/lib/events";
import { oid, iso } from "@/lib/serialize";

export type PublicUser = {
  id: string;
  email: string;
  displayName: string;
  bio: string;
  editorFontSize: number;
  defaultPreview: boolean;
  dailyFolder: string;
  createdAt: string;
};

export function toPublicUser(doc: Record<string, unknown>): PublicUser {
  return {
    id: oid(doc._id),
    email: String(doc.email ?? ""),
    displayName: String(doc.displayName ?? ""),
    bio: String(doc.bio ?? ""),
    editorFontSize: Number(doc.editorFontSize ?? 16),
    defaultPreview: Boolean(doc.defaultPreview ?? true),
    dailyFolder: String(doc.dailyFolder ?? "Journal"),
    createdAt: doc.createdAt ? iso(doc.createdAt) : "",
  };
}

export async function registerUser(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<PublicUser> {
  await connectDB();
  const existing = await User.findOne({ email: input.email }).select("_id").lean();
  if (existing) throw new ApiError("An account with that email already exists.", 409, "conflict");
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    email: input.email,
    passwordHash,
    displayName: input.displayName,
  });
  publish({ type: "user.registered", entity: "user", entityId: oid(user._id), actorId: oid(user._id) });
  return toPublicUser(user.toObject() as Record<string, unknown>);
}

export async function authenticate(email: string, password: string): Promise<PublicUser> {
  await connectDB();
  const user = await User.findOne({ email }).select("+passwordHash").lean();
  if (!user) throw new ApiError("Invalid email or password.", 401, "unauthorized");
  const okPw = await bcrypt.compare(password, String(user.passwordHash ?? ""));
  if (!okPw) throw new ApiError("Invalid email or password.", 401, "unauthorized");
  return toPublicUser(user as Record<string, unknown>);
}

export async function getUserById(userId: string): Promise<PublicUser | null> {
  await connectDB();
  const user = await User.findById(userId)
    .select("email displayName bio editorFontSize defaultPreview dailyFolder createdAt")
    .lean();
  if (!user) return null;
  return toPublicUser(user as Record<string, unknown>);
}

export async function updateSettings(
  userId: string,
  patch: {
    displayName?: string;
    bio?: string;
    editorFontSize?: number;
    defaultPreview?: boolean;
    dailyFolder?: string;
  },
): Promise<PublicUser> {
  await connectDB();
  const user = await User.findByIdAndUpdate(userId, { $set: patch }, { new: true, runValidators: true })
    .select("email displayName bio editorFontSize defaultPreview dailyFolder createdAt")
    .lean();
  if (!user) throw new ApiError("User not found.", 404, "not_found");
  publish({ type: "user.settings_updated", entity: "user", entityId: userId, actorId: userId });
  return toPublicUser(user as Record<string, unknown>);
}

export async function changePassword(userId: string, current: string, next: string): Promise<void> {
  await connectDB();
  const user = await User.findById(userId).select("+passwordHash").lean();
  if (!user) throw new ApiError("User not found.", 404, "not_found");
  const okPw = await bcrypt.compare(current, String(user.passwordHash ?? ""));
  if (!okPw) throw new ApiError("Current password is incorrect.", 401, "unauthorized");
  const passwordHash = await bcrypt.hash(next, 12);
  await User.updateOne({ _id: userId }, { $set: { passwordHash } });
  publish({ type: "user.password_changed", entity: "user", entityId: userId, actorId: userId });
}
