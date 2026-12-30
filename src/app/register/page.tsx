import { getIndiaZones } from "@/lib/catalog";
import { RegisterClient } from "@/components/RegisterClient";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const zones = await getIndiaZones().catch(() => [
    { zoneId: 1485, name: "Delhi", code: "DL" },
    { zoneId: 1493, name: "Maharashtra", code: "MH" },
  ]);
  return <RegisterClient zones={zones} />;
}
