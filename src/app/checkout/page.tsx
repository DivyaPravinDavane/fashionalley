import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getIndiaZones } from "@/lib/catalog";
import { CheckoutClient } from "@/components/CheckoutClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CheckoutPage() {
  const user = getSessionUser();
  if (!user) {
    redirect("/login?redirect=/checkout");
  }

  const zones = await getIndiaZones().catch(() => [
    { zoneId: 1485, name: "Delhi", code: "DL" },
    { zoneId: 1493, name: "Maharashtra", code: "MH" },
  ]);
  return <CheckoutClient zones={zones} />;
}
