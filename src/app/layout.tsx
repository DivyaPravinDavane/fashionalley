import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/context/StoreContext";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CartDrawer } from "@/components/CartDrawer";
import { SearchOverlay } from "@/components/SearchOverlay";
import { ToastBanner } from "@/components/ToastBanner";
import { getCategoriesTree, getAllInformationPages } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "FASHION ALLEY | Curated Hair Accessories, Clips, Scrunchies & Gift Combos",
  description:
    "Shop Fashion Alley's curated collection of hair claws, scrunchies, hair pins, kids accessories, and gift combos with Razorpay checkout.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [categories, informationPages] = await Promise.all([
    getCategoriesTree().catch(() => []),
    getAllInformationPages().catch(() => []),
  ]);

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..600&family=Playfair+Display:ital,wght@0,400..700;1,400..600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans bg-ivory text-cocoa min-h-screen flex flex-col selection:bg-blush selection:text-espresso">
        <StoreProvider>
          <Navbar categories={categories} />
          <main className="flex-1">{children}</main>
          <Footer informationPages={informationPages} />
          <CartDrawer />
          <SearchOverlay />
          <ToastBanner />
        </StoreProvider>
      </body>
    </html>
  );
}
