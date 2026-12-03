import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { AreaGuideSummary } from "@/types/property";
import { getAreaGuideDetail, getAreaGuidesIndex } from "@/lib/npc/parsers/area-guides";
import { mediaProxyPath } from "@/lib/npc/media";
import { JsonLd } from "@/components/seo/JsonLd";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { GuideDetailView } from "@/components/guides/GuideDetailView";
import { areaGuideJsonLd, buildAreaGuideMetadata } from "@/lib/seo/guides";

export const dynamic = "force-dynamic";

interface AreaGuideDetailPageProps {
  params: Promise<{ slug: string[] }>;
}

export async function generateMetadata({
  params,
}: AreaGuideDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildAreaGuideMetadata(slug);
}

export default async function AreaGuideDetailPage({ params }: AreaGuideDetailPageProps) {
  const { slug } = await params;

  if (!slug || slug.length === 0 || slug.length > 4) {
    notFound();
  }

  const [result, indexResult] = await Promise.all([
    getAreaGuideDetail(slug),
    getAreaGuidesIndex(),
  ]);

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND" || result.error.code === "INVALID_QUERY") {
      notFound();
    }

    return (
      <div className="bg-background">
        <div className="container-page py-14">
          <div className="mx-auto max-w-2xl space-y-6">
            <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              Area guide
            </h1>
            <UpstreamErrorState
              failure={result}
              title="We couldn’t load this area guide"
              description="The live area-guides feed did not respond. Retry to load the neighbourhood guide."
            />
          </div>
        </div>
      </div>
    );
  }

  const guide = {
    ...result.data,
    imageUrl: mediaProxyPath(result.data.imageUrl),
  };

  const relatedGuides: AreaGuideSummary[] = indexResult.ok
    ? indexResult.data
        .filter(
          (item) =>
            item.state === guide.state &&
            item.slug !== guide.slug &&
            item.name.toLowerCase() !== guide.name.toLowerCase(),
        )
        .slice(0, 4)
        .map((item) => ({ ...item, imageUrl: mediaProxyPath(item.imageUrl) }))
    : [];

  return (
    <>
      <JsonLd data={areaGuideJsonLd(result, slug)} />
      <GuideDetailView guide={guide} relatedGuides={relatedGuides} />
    </>
  );
}
