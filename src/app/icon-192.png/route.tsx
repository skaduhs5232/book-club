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
          borderRadius: "42px",
          color: "#FFFDF9",
          fontSize: 96,
          fontWeight: 800,
          fontFamily: "Georgia, serif",
        }}
      >
        CL
      </div>
    ),
    { width: 192, height: 192 }
  );
}
