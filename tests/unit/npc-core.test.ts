import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as postAction } from "@/app/api/actions/[action]/route";
import { POST as postPayment } from "@/app/api/payments/[...path]/route";
import {
  fetchUpstream,
  resolveUpstreamPath,
  UPSTREAM_TIMEOUT_MS,
} from "@/lib/npc/client";
import { isAllowedMediaUrl, resolveMediaUrl } from "@/lib/npc/media";
import {
  extractJsonLd,
  rewriteUpstreamUrl,
  sanitizeHtml,
  sanitizeText,
  scrubBrandText,
  stripTrackingParams,
} from "@/lib/npc/sanitize";

type NextFetchInit = RequestInit & {
  next?: { revalidate?: number; tags?: string[] };
};

function redirectResponse(location: string, status = 302): Response {
  return new Response(null, {
    status,
    headers: { Location: location },
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("upstream client", () => {
  it.each([
    "https://evil.com/x",
    "//evil.com",
    "/../../etc/passwd",
    "javascript:alert(1)",
    "/for-sale?next=https://evil.com",
    "/%2f%2fevil.com",
  ])("rejects unsafe path %s", async (path) => {
    const fetchMock = vi.fn(async () => new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    expect(() => resolveUpstreamPath(path)).toThrow(/unsafe/i);

    const result = await fetchUpstream(path, { revalidate: 300 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_QUERY");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("resolves relative paths against the allowlisted origin", () => {
    expect(resolveUpstreamPath("/for-sale/lagos?bedrooms=3")).toBe(
      "https://nigeriapropertycentre.com/for-sale/lagos?bedrooms=3",
    );
  });

  it("uses ISR revalidate, tags, and neutral headers", async () => {
    const fetchMock = vi.fn(async () => new Response("<html></html>", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchUpstream("/for-sale", {
      revalidate: 300,
      tags: ["listings"],
    });

    expect(result.ok).toBe(true);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, NextFetchInit];
    expect(init.next).toEqual({ revalidate: 300, tags: ["listings"] });
    expect(init.redirect).toBe("manual");
    expect(init.signal).toBeDefined();

    const headers = new Headers(init.headers);
    expect(headers.get("accept")).toBe("text/html,application/xhtml+xml");
    expect(headers.has("cookie")).toBe(false);
    expect(headers.has("authorization")).toBe(false);
  });

  it("maps abort to retryable UPSTREAM_TIMEOUT", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
      void input;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => {
            reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
          },
          { once: true },
        );
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const resultPromise = fetchUpstream("/for-sale", { revalidate: 300 });
    await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
    const result = await resultPromise;

    expect(result).toEqual({
      ok: false,
      error: {
        code: "UPSTREAM_TIMEOUT",
        message: "Upstream request timed out.",
        retryable: true,
      },
    });
  });

  it.each([301, 302, 303, 307, 308])(
    "follows same-origin relative redirect status %i",
    async (status) => {
      const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        void input;
        void init;
        return new Response("fallback", { status: 500 });
      });
      fetchMock
        .mockResolvedValueOnce(redirectResponse("/for-sale/lagos", status))
        .mockResolvedValueOnce(new Response("<html>redirected</html>", { status: 200 }));
      vi.stubGlobal("fetch", fetchMock);

      const result = await fetchUpstream("/for-sale", { revalidate: 300 });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toBe("<html>redirected</html>");
        expect(result.meta.upstreamPath).toBe("/for-sale/lagos");
      }
      expect(fetchMock).toHaveBeenCalledTimes(2);

      const calls = fetchMock.mock.calls as unknown as Array<[string, NextFetchInit]>;
      expect(calls[0][1].redirect).toBe("manual");
      expect(calls[1][1].signal).toBe(calls[0][1].signal);
    },
  );

  it.each(["https://evil.example/x", "//evil.example/x"])(
    "refuses cross-origin redirect %s",
    async (location) => {
      const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        void input;
        void init;
        return redirectResponse(location);
      });
      vi.stubGlobal("fetch", fetchMock);

      const result = await fetchUpstream("/for-sale", { revalidate: 300 });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        ok: false,
        error: {
          code: "UPSTREAM_UNAVAILABLE",
          message: "Upstream redirect left the allowlisted origin.",
          retryable: false,
        },
      });
    },
  );

  it("refuses redirect loops beyond three hops", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      void input;
      void init;
      return redirectResponse("/for-sale");
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchUpstream("/for-sale", { revalidate: 300 });

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(result).toEqual({
      ok: false,
      error: {
        code: "UPSTREAM_UNAVAILABLE",
        message: "Upstream redirect limit exceeded.",
        retryable: false,
      },
    });
  });

  it("follows same-origin absolute redirects", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      void input;
      void init;
      return new Response("fallback", { status: 500 });
    });
    fetchMock
      .mockResolvedValueOnce(
        redirectResponse("https://nigeriapropertycentre.com/for-rent/lagos?bedrooms=2"),
      )
      .mockResolvedValueOnce(new Response("<html>absolute</html>", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchUpstream("/for-sale", { revalidate: 300 });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("<html>absolute</html>");
      expect(result.meta.upstreamPath).toBe("/for-rent/lagos?bedrooms=2");
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("sanitizer", () => {
  const adHeavyHtml = `
    <html>
      <head>
        <script>gtag('config', 'G-TEST');</script>
        <script type="application/ld+json">{"@type":"ItemList","name":"Nigeria Property Centre"}</script>
        <meta name="google-site-verification" content="token">
        <noscript><img src="https://tracker.test/noscript.gif"></noscript>
      </head>
      <body>
        <ins class="adsbygoogle"></ins>
        <div class="ad-slot">sponsored</div>
        <div class="banner-ad">banner</div>
        <div id="google_ads_iframe">ad</div>
        <iframe src="https://ad.doubleclick.net/frame"></iframe>
        <img src="https://tracker.test/pixel.gif" width="1" height="1" alt="pixel">
        <a href="https://nigeriapropertycentre.com/for-sale/lagos?utm_source=google&gclid=g&bedrooms=3">Nigeria Property Centre listing</a>
      </body>
    </html>`;

  it("strips ads and trackers while preserving JSON-LD scripts", () => {
    const clean = sanitizeHtml(adHeavyHtml);

    expect(clean).not.toContain("gtag(");
    expect(clean).not.toContain("<noscript");
    expect(clean).not.toContain("<iframe");
    expect(clean).not.toContain("adsbygoogle");
    expect(clean).not.toContain("ad-slot");
    expect(clean).not.toContain("banner-ad");
    expect(clean).not.toContain("google_ads");
    expect(clean).not.toContain("doubleclick");
    expect(clean).not.toContain("google-site-verification");
    expect(clean).not.toContain("tracker.test");
    expect(clean).not.toContain("Nigeria Property Centre");
    expect(clean).toContain('type="application/ld+json"');
  });

  it("removes tracking query parameters", () => {
    expect(
      stripTrackingParams(
        "https://nigeriapropertycentre.com/for-sale/lagos?utm_source=google&gclid=g&fbclid=f&_ga=1&_gl=2&bedrooms=3",
      ),
    ).toBe("https://nigeriapropertycentre.com/for-sale/lagos?bedrooms=3");
  });

  it("scrubs both -re and -er brand spellings and their artifacts", () => {
    expect(scrubBrandText("Nigerian Property Center")).toBe("ChrisHomes");
    expect(scrubBrandText("Nigeria Property Center")).toBe("ChrisHomes");
    expect(scrubBrandText("Nigerian Property Centre")).toBe("ChrisHomes");
    expect(scrubBrandText("Nigeria Property Centre")).toBe("ChrisHomes");
    expect(scrubBrandText("(NPC)")).toBe("ChrisHomes");
    expect(scrubBrandText("NPC")).toBe("ChrisHomes");
    expect(scrubBrandText("www.nigeriapropertycenter.com")).toBe("ChrisHomes");
    expect(scrubBrandText("https://www.nigeriapropertycentre.com/for-sale")).toBe(
      "ChrisHomes/for-sale",
    );

    /* Already-partially-scrubbed artifacts must still collapse to one brand. */
    expect(scrubBrandText("Nigerian Property Center (ChrisHomes)")).toBe("ChrisHomes");
    expect(scrubBrandText("Nigeria Property Center (NPC)")).toBe("ChrisHomes");
    expect(scrubBrandText("ChrisHomes ChrisHomes")).toBe("ChrisHomes");
    expect(scrubBrandText("ChrisHomes (NPC)")).toBe("ChrisHomes");

    /* Never touch ordinary words that merely contain "center". */
    expect(scrubBrandText("business center")).toBe("business center");
    expect(scrubBrandText("Lekki business center and mall")).toBe(
      "Lekki business center and mall",
    );
  });

  it("scrubs NPC branding and rewrites NPC links to ChrisHomes paths", () => {
    expect(sanitizeText("<p>Nigeria Property Centre (NPC) in nigeriapropertycentre.com</p>")).toBe(
      "ChrisHomes in ChrisHomes",
    );
    expect(scrubBrandText("NPC data by Nigeria Property Centre")).toBe(
      "ChrisHomes data by ChrisHomes",
    );
    expect(rewriteUpstreamUrl("https://nigeriapropertycentre.com/agents/abc?utm_source=x")).toBe(
      "/agents/abc",
    );
    expect(
      rewriteUpstreamUrl(
        "https://nigeriapropertycentre.com/for-sale/lagos/lekki/3480530-luxury?gclid=x",
      ),
    ).toBe("/property/for-sale/lagos/lekki/3480530-luxury");
  });

  it("rewrites links and text inside sanitized HTML", () => {
    const clean = sanitizeHtml(adHeavyHtml);
    expect(clean).toContain('href="/for-sale/lagos?bedrooms=3"');
    expect(clean).toContain("ChrisHomes listing");
  });

  it("sanitizes extracted JSON-LD strings", () => {
    const html = `<script type="application/ld+json">{"name":"Nigeria Property Centre","url":"https://nigeriapropertycentre.com/for-sale?utm_source=x"}</script>`;
    expect(extractJsonLd(html)).toEqual([
      { name: "ChrisHomes", url: "/for-sale" },
    ]);
  });

  it.each([
    "data-ad-box",
    "data-ad-placeholder",
    "data-ad-client",
    "data-ad-slot",
    "data-ad-format",
    "data-deferred-teleport",
  ])("removes banned ad attribute %s", (attribute) => {
    const clean = sanitizeHtml(`<div ${attribute}="1">sponsored</div><p>keep</p>`);

    expect(clean).not.toContain(attribute);
    expect(clean).toContain("keep");
  });

  it("removes amp-ad and advert-class nodes", () => {
    const clean = sanitizeHtml(
      '<amp-ad width="300"></amp-ad><div class="advert-banner">ad</div><section class="content">keep</section>',
    );

    expect(clean).not.toContain("amp-ad");
    expect(clean).not.toContain("advert-banner");
    expect(clean).toContain("keep");
  });

  it.each([
    "https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fexample.com",
    "https://twitter.com/intent/tweet?url=https%3A%2F%2Fexample.com",
    "https://x.com/intent/tweet?url=https%3A%2F%2Fexample.com",
    "https://www.linkedin.com/shareArticle?mini=true&url=https%3A%2F%2Fexample.com",
    "https://pinterest.com/pin/create/button/?url=https%3A%2F%2Fexample.com",
    "https://telegram.me/share/url?url=https%3A%2F%2Fexample.com",
    "https://t.me/share/url?url=https%3A%2F%2Fexample.com",
  ])("removes off-platform share link %s", (href) => {
    const clean = sanitizeHtml(`<p>keep</p><a href="${href}">Share</a>`);

    expect(clean).not.toContain(new URL(href).hostname);
    expect(clean).not.toContain("Share");
    expect(clean).toContain("keep");
  });

  it("strips showtype segments from list and detail paths", () => {
    expect(
      rewriteUpstreamUrl(
        "https://nigeriapropertycentre.com/for-sale/houses/lagos/lekki/showtype/3801126-slug",
      ),
    ).toBe("/property/for-sale/houses/lagos/lekki/3801126-slug");
    expect(
      rewriteUpstreamUrl("/for-sale/houses/lagos/lekki/showtype"),
    ).toBe("/for-sale/houses/lagos/lekki");
    expect(
      rewriteUpstreamUrl(
        "https://nigeriapropertycentre.com/for-sale/houses/showtype/lagos/lekki/showtype/3801126-slug?utm_source=x&bedrooms=2#top",
      ),
    ).toBe("/property/for-sale/houses/lagos/lekki/3801126-slug?bedrooms=2#top");
    expect(
      rewriteUpstreamUrl(
        "https://nigeriapropertycentre.com/for-sale/houses/lagos/lekki/showtype?bedrooms=2#top",
      ),
    ).toBe("/for-sale/houses/lagos/lekki?bedrooms=2#top");
  });

  it("keeps normal detail routes unchanged by showtype stripping", () => {
    expect(
      rewriteUpstreamUrl(
        "https://nigeriapropertycentre.com/for-sale/houses/lagos/lekki/3801126-slug",
      ),
    ).toBe("/property/for-sale/houses/lagos/lekki/3801126-slug");
  });
});

describe("media adapter", () => {
  it("returns allowlisted URLs byte-identically", () => {
    const url =
      "https://images.nigeriapropertycentre.com/properties/images/thumbs/123/photo.webp?width=640&quality=80";
    const resolved = resolveMediaUrl(url);
    expect(resolved).toBe(url);
    expect(resolved === url).toBe(true);
    expect(isAllowedMediaUrl("https://assets.nigeriapropertycentre.com/guides/lagos.webp")).toBe(
      true,
    );
  });

  it("rejects non-allowlisted hosts and non-https URLs", () => {
    expect(resolveMediaUrl("https://evil.com/photo.jpg")).toBeNull();
    expect(resolveMediaUrl("http://images.nigeriapropertycentre.com/photo.webp")).toBeNull();
    expect(resolveMediaUrl(null)).toBeNull();
  });
});

describe("static error routes", () => {
  it("returns deterministic 503 payment error", async () => {
    const request = new Request("https://chrisomes.test/api/payments/checkout", {
      method: "POST",
    });
    const response = await postPayment(request, {
      params: Promise.resolve({ path: ["checkout"] }),
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      ok: false,
      error: {
        code: "PAYMENT_UNAVAILABLE",
        message: "An error occurred. Online payments are currently unavailable. Please try again later.",
        retryable: false,
      },
    });
  });

  it("returns deterministic 503 action error", async () => {
    const request = new Request("https://chrisomes.test/api/actions/inquiry", {
      method: "POST",
    });
    const response = await postAction(request, {
      params: Promise.resolve({ action: "inquiry" }),
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      ok: false,
      error: {
        code: "ACTION_UNAVAILABLE",
        message: "An error occurred. Please try again later.",
        retryable: false,
      },
    });
  });
});
