import OwnerView from "./owner-view";

export default async function OwnerPage({
  params,
}: {
  params: Promise<{ storeId: string }>;
}) {
  const { storeId } = await params;
  return <OwnerView storeId={storeId} />;
}
