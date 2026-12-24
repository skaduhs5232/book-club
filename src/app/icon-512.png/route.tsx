import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#B85038",
          borderRadius: "112px",
          color: "#FFFDF9",
          fontSize: 250,
          fontWeight: 800,
          fontFamily: "Georgia, serif",
        }}
      >
        CL
      </div>
    ),
    { width: 512, height: 512 }
  );
}
