import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

/**
 * Apple Touch Icon for ChrisHomes: white C+House mark on emerald (#047857).
 */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#047857",
          borderRadius: 40,
        }}
      >
        <svg width="124" height="124" viewBox="0 0 100 100" fill="#FFFFFF">
          <path d="M36 12 Q39 10 44 10 H62 L49 23 L38 34 V28 H33 V39 L23 49 L12 38 V36 Q12 33 15 30 Z" />
          <path d="M68 10 L86 28 C90 32 89 40 82 40 H67 L53 26 Z" />
          <path d="M12 44 L58 90 H41 Q37 90 34 87 L15 68 Q12 65 12 61 Z" />
          <path d="M66 60 H82 C89 60 90 68 86 72 L68 90 L53 75 Z" />
          <rect x="43" y="45" width="6" height="6" rx="0.8" />
          <rect x="51" y="45" width="6" height="6" rx="0.8" />
          <rect x="43" y="53" width="6" height="6" rx="0.8" />
          <rect x="51" y="53" width="6" height="6" rx="0.8" />
        </svg>
      </div>
    ),
    {
      ...size,
    },
  );
}
