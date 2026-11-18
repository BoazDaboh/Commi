import { notFound } from "next/navigation";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { adminNavigation } from "@/lib/admin";

export function generateStaticParams() {
  return adminNavigation
    .filter(({ id }) => id !== "overview")
    .map(({ id }) => ({ section: id }));
}

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const entry = adminNavigation.find(
    ({ id }) => id === section && id !== "overview",
  );
  if (!entry) notFound();
  return <AdminDashboard section={entry.id} />;
}
