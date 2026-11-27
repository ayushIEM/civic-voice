import { ReportDetails } from "@/components/workflows";

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReportDetails id={decodeURIComponent(id)} />;
}
