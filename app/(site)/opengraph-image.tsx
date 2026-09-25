import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const logoBuffer = await readFile(path.join(process.cwd(), "app", "icon.png"));
  const logoSrc = `data:image/png;base64,${logoBuffer.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#120b1d",
          fontFamily: "sans-serif",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} width={160} height={160} alt="" />
        <div
          style={{
            marginTop: 36,
            fontSize: 64,
            fontWeight: 700,
            color: "#f4efe4",
            letterSpacing: -1,
          }}
        >
          Ojaskaraa Builders
        </div>
        <div style={{ marginTop: 16, fontSize: 30, color: "#eabe3a" }}>
          Construction &amp; Architecture — Bharatpur &amp; Kathmandu, Nepal
        </div>
      </div>
    ),
    { ...size }
  );
}
