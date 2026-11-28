import { getIndiaZones } from "@/lib/catalog";
import { CheckoutClient } from "@/components/CheckoutClient";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const zones = await getIndiaZones().catch(() => [
    { zoneId: 1485, name: "Delhi", code: "DL" },
    { zoneId: 1493, name: "Maharashtra", code: "MH" },
  ]);
  return <CheckoutClient zones={zones} />;
}
