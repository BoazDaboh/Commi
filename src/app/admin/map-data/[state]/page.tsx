import { notFound } from "next/navigation";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { locations } from "@/lib/locations";

export default async function StateMapPage({ params }: { params: Promise<{ state: string }> }) {
  const { state } = await params;
  const location = locations.find((item) => item.slug === state);
  if (!location) notFound();
  return <AdminDashboard section="map-data" mapState={location.name.replace(" State", "")} />;
}
