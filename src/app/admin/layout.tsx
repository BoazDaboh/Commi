import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";
import { demoWorkspace } from "@/lib/admin-demo";

export const metadata: Metadata = {
  title: "Commi | Admin preview",
  description: "Commi dashboard interface using sample data.",
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell initial={demoWorkspace}>{children}</AdminShell>;
}
