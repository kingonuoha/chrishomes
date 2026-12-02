import type { JsonLdObject } from "@/lib/seo/jsonld";

export interface JsonLdProps {
  /** One schema object or an array of independent schema objects. */
  data: JsonLdObject | JsonLdObject[] | null | undefined;
  /** Optional DOM id, useful when a page emits several JSON-LD blocks. */
  id?: string;
}

/**
 * Server-only JSON-LD renderer.
 *
 * `<` is escaped so upstream/user text inside a schema value can never break
 * out of the script element. No client directive: this ships zero JS.
 */
export function JsonLd({ data, id }: JsonLdProps) {
  if (!data) {
    return null;
  }

  if (Array.isArray(data) && data.length === 0) {
    return null;
  }

  const json = JSON.stringify(data).replace(/</g, "\\u003c");

  return (
    <script
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
