import CustomerView from "./customer-view";

export default async function StorePage({
  params,
}: {
  params: Promise<{ storeId: string }>;
}) {
  const { storeId } = await params;
  return <CustomerView storeId={storeId} />;
}
