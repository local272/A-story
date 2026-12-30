import { notFound } from "next/navigation";
import { Chapter13WorldHost } from "@/components/story/ch13-world/Chapter13WorldHost";

/**
 * Isolated Stage B 3D Environment Prototype Route.
 * Not linked from Entrance, Garden, or Owner Studio; does not touch auth or progression.
 * Disabled in production builds via server-side notFound() guard.
 */
export default function Chapter13StageBPrototypePage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <Chapter13WorldHost ownerPreview />;
}
