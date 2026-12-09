import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/seo";
import HomepagePreview from "./preview";

export const metadata: Metadata = { title: "Homepage directions", ...NO_INDEX };

export default function HomepagePreviewPage() {
  return <HomepagePreview />;
}
