import { notFound } from "next/navigation";
import AdminDashboard from "@/components/admin/AdminDashboard";
import MapStatePicker from "@/components/admin/MapStatePicker";
import { adminNavigation } from "@/lib/admin";
import ResearchFeed from "@/components/maps/ResearchFeed";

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
  return entry.id === "map-data" ? <MapStatePicker /> : entry.id === "research" ? <ResearchFeed embedded /> : <AdminDashboard section={entry.id} />;
}
