/* eslint-disable @next/next/no-img-element */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "ChrisHomes — Find Your Next Home Across Nigeria";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const font500 = readFileSync(join(process.cwd(), "src/assets/fonts/plus-jakarta-sans-500.woff"));
const font700 = readFileSync(join(process.cwd(), "src/assets/fonts/plus-jakarta-sans-700.woff"));
const font800 = readFileSync(join(process.cwd(), "src/assets/fonts/plus-jakarta-sans-800.woff"));

const housePhoto = `data:image/jpeg;base64,${readFileSync(
  join(process.cwd(), "public/images/og-house.jpg"),
).toString("base64")}`;

const apartmentPhoto = `data:image/jpeg;base64,${readFileSync(
  join(process.cwd(), "public/images/og-apartment.jpg"),
).toString("base64")}`;

function ListingPreviewCard({
  title,
  meta,
  photoSrc,
  tilt,
}: {
  title: string;
  meta: string;
  photoSrc: string;
  tilt: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: 272,
        borderRadius: 20,
        background: "#FFFFFF",
        padding: 12,
        boxShadow: "0 26px 52px rgba(2, 44, 34, 0.48)",
        transform: tilt,
      }}
    >
      <div
        style={{
          display: "flex",
          position: "relative",
          width: 248,
          height: 152,
          borderRadius: 14,
          overflow: "hidden",
        }}
      >
        <img
          src={photoSrc}
          alt=""
          width={248}
          height={152}
          style={{
            width: 248,
            height: 152,
            objectFit: "cover",
          }}
        />
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: 10,
            left: 10,
            alignItems: "center",
            gap: 6,
            borderRadius: 999,
            background: "rgba(255, 255, 255, 0.96)",
            border: "1px solid rgba(15, 23, 42, 0.1)",
            padding: "4px 10px 4px 6px",
            fontSize: 12,
            fontWeight: 700,
            color: "#047857",
          }}
        >
          <div
            style={{
              display: "flex",
              width: 15,
              height: 15,
              borderRadius: 999,
              background: "#059669",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="9" height="9" viewBox="0 0 12 12" fill="none">
              <path
                d="M2.2 6.2L4.8 8.8L9.8 3.4"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span>Verified</span>
        </div>

        <div
          style={{
            display: "flex",
            position: "absolute",
            top: 10,
            right: 10,
            width: 28,
            height: 28,
            borderRadius: 999,
            background: "rgba(255, 255, 255, 0.96)",
            border: "1px solid rgba(15, 23, 42, 0.1)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.2">
            <path d="M12 20.5s-7-4.4-7-10a4.2 4.2 0 0 1 7-3.1 4.2 4.2 0 0 1 7 3.1c0 5.6-7 10-7 10Z" />
          </svg>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "12px 4px 4px",
          gap: 5,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 16,
            fontWeight: 700,
            color: "#0F172A",
            letterSpacing: "-0.01em",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 13,
            fontWeight: 500,
            color: "#475569",
          }}
        >
          {meta}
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
          padding: "38px 46px 28px",
          background: "linear-gradient(135deg, #022C22 0%, #064E3B 55%, #065F46 100%)",
          color: "#FFFFFF",
          fontFamily: '"Plus Jakarta Sans"',
        }}
      >
        {/* Subtle emerald ambient glow */}
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: -140,
            left: "50%",
            width: 820,
            height: 440,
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
          <svg width="48" height="48" viewBox="0 0 100 100" fill="#FFFFFF">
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
              fontSize: 38,
              fontWeight: 800,
              letterSpacing: "-0.025em",
            }}
          >
            <span style={{ color: "#FFFFFF" }}>Chris</span>
            <span style={{ color: "#34D399" }}>Homes</span>
          </div>
        </div>

        {/* Center triptych: left photo card, bold headline, right photo card */}
        <div
          style={{
            display: "flex",
            width: "100%",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 20,
          }}
        >
          <ListingPreviewCard
            title="5-bed detached duplex"
            meta="Lekki · 5 bd · 5 ba"
            photoSrc={housePhoto}
            tilt="rotate(-6deg)"
          />

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              maxWidth: 520,
              gap: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                fontSize: 70,
                fontWeight: 800,
                lineHeight: 1.03,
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
                lineHeight: 1.3,
              }}
            >
              Homes, flats, land & short lets across Nigeria
            </div>
          </div>

          <ListingPreviewCard
            title="2-bedroom apartment"
            meta="Port Harcourt · 2 bd · 2 ba"
            photoSrc={apartmentPhoto}
            tilt="rotate(6deg)"
          />
        </div>

        {/* Bottom search bar + domain caption */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: 560,
              height: 64,
              borderRadius: 999,
              background: "#FFFFFF",
              padding: "8px 8px 8px 24px",
              boxShadow: "0 20px 40px rgba(2, 44, 34, 0.4)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                fontSize: 19,
                color: "#475569",
                fontWeight: 500,
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2.3">
                <path d="M12 21s-6-5.686-6-10a6 6 0 1 1 12 0c0 4.314-6 10-6 10Z" />
                <circle cx="12" cy="11" r="2.2" />
              </svg>
              <span>Search homes and land</span>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                height: 48,
                padding: "0 28px",
                borderRadius: 999,
                background: "#059669",
                color: "#FFFFFF",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.5">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <span>Search</span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 15,
              fontWeight: 700,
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
      fonts: [
        { name: "Plus Jakarta Sans", data: font500, weight: 500, style: "normal" },
        { name: "Plus Jakarta Sans", data: font700, weight: 700, style: "normal" },
        { name: "Plus Jakarta Sans", data: font800, weight: 800, style: "normal" },
      ],
    },
  );
}
