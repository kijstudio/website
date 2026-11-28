import type { Metadata } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { getDefaultShareImage } from "@/lib/seo";
import "@/styles/global.css";

export async function generateMetadata(): Promise<Metadata> {
  const shareImage = await getDefaultShareImage();

  return {
    title: {
      default: "KIJ Studio",
      template: "%s | KIJ Studio",
    },
    description:
      "Bringing your dream spaces to life with creative design and breathtaking visuals.",
    keywords: [
      "KIJ Studio",
      "interior design",
      "architectural visualization",
      "3D rendering",
    ],
    metadataBase: new URL("https://kijstudio.com"),
    openGraph: {
      type: "website",
      siteName: "KIJ Studio",
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      images: [shareImage.url],
    },
    icons: {
      icon: "/images/favicon.png",
    },
    manifest: "/site.webmanifest",
  };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://use.typekit.net/gzh3byk.css" />
      </head>
      <body>
        {children}
        <GoogleAnalytics gaId="G-086HYGYM9B" />
      </body>
    </html>
  );
}
