import { CountDetailPage } from "@/features/warehouses";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CountDetailPage id={id} />;
}
