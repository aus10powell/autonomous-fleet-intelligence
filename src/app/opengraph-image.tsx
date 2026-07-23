import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Autonomous Fleet Intelligence — portfolio case study";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 72,
          background: "linear-gradient(145deg, #06101c 0%, #0a1628 50%, #102038 100%)",
          color: "#e8eef5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 22, letterSpacing: 4, color: "#22d3ee", textTransform: "uppercase" }}>
          Portfolio case study
        </div>
        <div style={{ fontSize: 64, marginTop: 20, lineHeight: 1.1, maxWidth: 900 }}>
          Autonomous Fleet Intelligence
        </div>
        <div style={{ fontSize: 28, marginTop: 24, color: "#94a3b8", maxWidth: 860 }}>
          AI for reliable autonomous systems in the real world
        </div>
      </div>
    ),
    { ...size },
  );
}
