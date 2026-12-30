export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type User = {
  id: string; email: string; username: string | null; password_hash: string | null;
  full_name: string | null; phone: string | null; is_verified: boolean; status: string;
  must_change_password: boolean; role: string; created_at: string; updated_at: string;
};
export type UserInsert = Partial<User> & { email: string };
export type UserUpdate = Partial<User>;
export type Otp = {
  id: string; user_id: string | null; email: string; code_hash: string;
  purpose: "signup" | "login" | "reset"; expires_at: string; used_at: string | null;
  attempts: number; max_attempts: number; created_at: string;
};
export type OtpInsert = {
  id?: string; user_id?: string | null; email: string; code_hash: string;
  purpose: "signup" | "login" | "reset"; expires_at: string; used_at?: string | null;
  attempts?: number; max_attempts?: number;
};
export type Session = {
  id: string; user_id: string; token_jti: string; expires_at: string; created_at: string;
  revoked_at: string | null; impersonator_id: string | null; impersonation_reason: string | null;
  ip_address: string | null; user_agent: string | null;
};
export interface Database {
  public: {
    Tables: {
      users: { Row: User; Insert: UserInsert; Update: UserUpdate };
      otps: { Row: Otp; Insert: OtpInsert; Update: Partial<Otp> };
      sessions: { Row: Session; Insert: Omit<Partial<Session>, "user_id" | "token_jti" | "expires_at"> & { user_id: string; token_jti: string; expires_at: string }; Update: Partial<Session> };
      rate_limits: {
        Row: { id: string; key: string; window_start: string; count: number; created_at: string; updated_at: string };
        Insert: { key: string; window_start: string; count?: number };
        Update: { count?: number; updated_at?: string };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
