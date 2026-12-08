import { ImageResponse } from "next/og";

export const alt = "ChrisHomes — Find Your Next Home Across Nigeria";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

function ListingPreviewCard({
  title,
  meta,
  price,
  tilt,
  variant,
}: {
  title: string;
  meta: string;
  price: string;
  tilt: string;
  variant: "house" | "flat";
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: 248,
        borderRadius: 20,
        background: "#FFFFFF",
        padding: 12,
        boxShadow: "0 24px 48px rgba(2, 44, 34, 0.45)",
        transform: tilt,
      }}
    >
      <div
        style={{
          display: "flex",
          position: "relative",
          width: "100%",
          height: 142,
          borderRadius: 14,
          background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: 10,
            left: 10,
            alignItems: "center",
            gap: 5,
            borderRadius: 999,
            background: "#FFFFFF",
            padding: "4px 10px",
            fontSize: 12,
            fontWeight: 700,
            color: "#047857",
          }}
        >
          Verified
        </div>
        {variant === "house" ? (
          <svg width="86" height="86" viewBox="0 0 64 64" fill="none">
            <path
              d="M8 30 L32 10 L56 30 V54 H8 V30 Z"
              fill="#059669"
              fillOpacity="0.18"
              stroke="#047857"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <rect x="25" y="36" width="14" height="18" rx="2" fill="#047857" />
            <rect x="15" y="34" width="7" height="7" rx="1.5" fill="#10B981" />
            <rect x="42" y="34" width="7" height="7" rx="1.5" fill="#10B981" />
          </svg>
        ) : (
          <svg width="86" height="86" viewBox="0 0 64 64" fill="none">
            <rect
              x="14"
              y="10"
              width="36"
              height="44"
              rx="4"
              fill="#059669"
              fillOpacity="0.18"
              stroke="#047857"
              strokeWidth="3"
            />
            <rect x="21" y="18" width="8" height="8" rx="1.5" fill="#047857" />
            <rect x="35" y="18" width="8" height="8" rx="1.5" fill="#047857" />
            <rect x="21" y="30" width="8" height="8" rx="1.5" fill="#10B981" />
            <rect x="35" y="30" width="8" height="8" rx="1.5" fill="#10B981" />
            <rect x="27" y="42" width="10" height="12" rx="1.5" fill="#047857" />
          </svg>
        )}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "12px 4px 4px",
          gap: 4,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 15,
            fontWeight: 700,
            color: "#0F172A",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 12,
            fontWeight: 600,
            color: "#475569",
          }}
        >
          <span>{meta}</span>
          <span style={{ color: "#047857", fontWeight: 700 }}>{price}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Rich 1200x630 OpenGraph share preview image for ChrisHomes.
 */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          position: "relative",
          padding: "44px 48px 34px",
          background: "linear-gradient(135deg, #022C22 0%, #064E3B 55%, #065F46 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        {/* Subtle emerald ambient glow */}
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: -120,
            left: "50%",
            width: 760,
            height: 420,
            borderRadius: 999,
            background: "radial-gradient(circle, rgba(16,185,129,0.28) 0%, rgba(16,185,129,0) 70%)",
            transform: "translateX(-50%)",
          }}
        />

        {/* Top centered logo + wordmark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          <svg width="46" height="46" viewBox="0 0 100 100" fill="#FFFFFF">
            <path d="M36 12 Q39 10 44 10 H62 L49 23 L38 34 V28 H33 V39 L23 49 L12 38 V36 Q12 33 15 30 Z" />
            <path d="M68 10 L86 28 C90 32 89 40 82 40 H67 L53 26 Z" />
            <path d="M12 44 L58 90 H41 Q37 90 34 87 L15 68 Q12 65 12 61 Z" />
            <path d="M66 60 H82 C89 60 90 68 86 72 L68 90 L53 75 Z" />
            <rect x="43" y="45" width="6" height="6" rx="0.8" />
            <rect x="51" y="45" width="6" height="6" rx="0.8" />
            <rect x="43" y="53" width="6" height="6" rx="0.8" />
            <rect x="51" y="53" width="6" height="6" rx="0.8" />
          </svg>
          <div
            style={{
              display: "flex",
              fontSize: 34,
              fontWeight: 800,
              letterSpacing: "-0.02em",
            }}
          >
            <span style={{ color: "#FFFFFF" }}>Chris</span>
            <span style={{ color: "#34D399" }}>Homes</span>
          </div>
        </div>

        {/* Center triptych: left card, headline, right card */}
        <div
          style={{
            display: "flex",
            width: "100%",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <ListingPreviewCard
            title="4-bed detached duplex"
            meta="Lekki, Lagos"
            price="For Sale"
            tilt="rotate(-6deg)"
            variant="house"
          />

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              maxWidth: 500,
              gap: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                fontSize: 58,
                fontWeight: 800,
                lineHeight: 1.06,
                letterSpacing: "-0.03em",
              }}
            >
              <span>Find your</span>
              <span>next home</span>
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 22,
                fontWeight: 500,
                color: "#D1FAE5",
                lineHeight: 1.35,
              }}
            >
              Homes, flats, land & short lets across Nigeria
            </div>
          </div>

          <ListingPreviewCard
            title="2-bed luxury apartment"
            meta="Maitama, Abuja"
            price="For Rent"
            tilt="rotate(6deg)"
            variant="flat"
          />
        </div>

        {/* Bottom search bar + domain pill */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: 540,
              height: 62,
              borderRadius: 999,
              background: "#FFFFFF",
              padding: "8px 8px 8px 24px",
              boxShadow: "0 18px 36px rgba(2, 44, 34, 0.35)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                fontSize: 18,
                color: "#64748B",
                fontWeight: 500,
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2.2">
                <path d="M12 21s-6-5.686-6-10a6 6 0 1 1 12 0c0 4.314-6 10-6 10Z" />
                <circle cx="12" cy="11" r="2.2" />
              </svg>
              <span>Search Lagos, Abuja, Port Harcourt...</span>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: 46,
                padding: "0 26px",
                borderRadius: 999,
                background: "#059669",
                color: "#FFFFFF",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              Search
            </div>
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 15,
              fontWeight: 600,
              color: "#A7F3D0",
              letterSpacing: "0.04em",
            }}
          >
            chrishomes.org
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
