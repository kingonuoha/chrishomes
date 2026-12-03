import { ImageResponse } from "next/og";

export const size = {
  width: 64,
  height: 64,
};

export const contentType = "image/png";

/**
 * Generated ChrisHomes favicon: white "C" on emerald (#047857).
 * Kept geometric and high-contrast so it stays crisp at 16px.
 */
export default function Icon() {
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
          borderRadius: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            color: "#FFFFFF",
            fontFamily: "sans-serif",
            fontSize: 44,
            fontWeight: 800,
            lineHeight: 1,
            marginTop: -3,
          }}
        >
          C
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
