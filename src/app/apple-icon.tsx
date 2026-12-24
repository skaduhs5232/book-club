import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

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
          background: "#B85038",
          borderRadius: "38px",
          color: "#FFFDF9",
          fontSize: 88,
          fontWeight: 800,
          fontFamily: "Georgia, serif",
        }}
      >
        CL
      </div>
    ),
    { ...size }
  );
}
