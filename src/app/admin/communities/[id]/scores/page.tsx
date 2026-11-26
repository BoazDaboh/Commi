import CommunityEditPage from "@/components/admin/CommunityEditPage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CommunityEditPage id={id} mode="scores" />;
}
