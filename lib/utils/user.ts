import type { User } from "@/types/database";
import type { PublicUser } from "@/types/api";

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id, email: user.email, username: user.username ?? null,
    fullName: user.full_name, phone: user.phone, isVerified: user.is_verified,
    status: user.status, role: user.role, mustChangePassword: user.must_change_password,
    createdAt: user.created_at,
  };
}
