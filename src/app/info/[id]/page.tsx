import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { getInformationPage, getAllInformationPages } from "@/lib/catalog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function InformationPage({
  params,
}: {
  params: { id: string };
}) {
  const id = Number(params.id);
  if (!Number.isFinite(id) || id <= 0) {
    notFound();
  }

  const [info, allInfos] = await Promise.all([
    getInformationPage(id),
    getAllInformationPages(),
  ]);

  if (!info) {
    notFound();
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
      <nav className="flex items-center gap-2 text-xs text-cocoa/65 mb-6">
        <Link href="/" className="hover:text-espresso">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-espresso font-medium">{info.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-4 rounded-3xl bg-blush-soft/75 border border-blush p-5 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-cocoa/60 px-3 pb-2">
            Information Pages
          </p>
          {allInfos.map((page) => (
            <Link
              key={page.informationId}
              href={`/info/${page.informationId}`}
              className={`block px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                page.informationId === info.informationId
                  ? "bg-espresso text-ivory"
                  : "text-espresso hover:bg-white/70"
              }`}
            >
              {page.title}
            </Link>
          ))}
        </aside>

        <article className="lg:col-span-8 rounded-3xl bg-white/90 border border-blush/55 shadow-card p-6 sm:p-8">
          <h1 className="font-serif text-3xl sm:text-4xl text-espresso pb-4 border-b border-blush/50">
            {info.title}
          </h1>
          <div
            className="mt-6 prose prose-sm max-w-none text-cocoa/85 leading-relaxed space-y-3"
            dangerouslySetInnerHTML={{ __html: info.description }}
          />
        </article>
      </div>
    </div>
  );
}
