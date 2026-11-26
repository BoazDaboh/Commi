import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";
import { demoWorkspace } from "@/lib/admin-demo";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Commi | Admin preview",
  description: "Commi dashboard interface using sample data.",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const client = await createClient();
  const { data } = client ? await client.auth.getUser() : { data: { user: null } };
  const allowed = (process.env.COMMI_ADMIN_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!data.user) redirect("/admin-login");
  if (!data.user.email_confirmed_at || !data.user.email || !allowed.includes(data.user.email.toLowerCase())) redirect("/admin-login?error=admin-access");
  return <AdminShell initial={demoWorkspace}>{children}</AdminShell>;
}
