import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { AreaGuidesIndexView } from "@/components/guides/AreaGuidesIndexView";
import { getAreaGuidesIndex } from "@/lib/npc/parsers/area-guides";
import { areaGuidesJsonLd, buildAreaGuidesMetadata } from "@/lib/seo/guides";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return buildAreaGuidesMetadata();
}

export default async function AreaGuidesIndexPage() {
  const result = await getAreaGuidesIndex();

  return (
    <>
      <JsonLd data={areaGuidesJsonLd(result)} />
      <AreaGuidesIndexView />
    </>
  );
}
