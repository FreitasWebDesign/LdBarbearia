import "server-only";

import { redirect } from "next/navigation";

import type { AdminIdentity } from "@/components/admin/types";
import { createClient } from "@/lib/supabase/server";

type AdminProfile = {
  active: boolean;
  full_name: string | null;
  role: string;
};

function isSupportedRole(role: string) {
  return role === "owner" || role === "admin";
}

export async function getCurrentAdmin(): Promise<AdminIdentity | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("admin_profiles")
    .select("full_name, role, active")
    .eq("user_id", user.id)
    .maybeSingle<AdminProfile>();

  if (profileError || !profile?.active || !isSupportedRole(profile.role)) {
    return null;
  }

  return {
    email: user.email ?? null,
    fullName: profile.full_name,
    role: profile.role,
  };
}

/**
 * Page/action guard. Database RLS remains mandatory and is the final authority;
 * this keeps unauthorized users from rendering or executing app-level features.
 */
export async function requireAdmin(): Promise<AdminIdentity> {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login?error=not-authorized");
  }

  return admin;
}
