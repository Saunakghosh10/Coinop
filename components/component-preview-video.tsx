"use client";

import { usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * A short silent loop of a component in use. With reduced motion it shows
 * the finished frame instead and does not play.
 */
export const ComponentPreviewVideo = ({ name }: { name: string }) => {
  const reduced = usePrefersReducedMotion();
  const poster = `/previews/${name}.jpg`;

  if (reduced) {
    return (
      // oxlint-disable-next-line nextjs/no-img-element
      <img
        src={poster}
        alt=""
        width={640}
        height={360}
        className="block aspect-video w-full object-cover"
      />
    );
  }

  return (
    <video
      src={`/previews/${name}.mp4`}
      poster={poster}
      width={640}
      height={360}
      autoPlay
      loop
      muted
      playsInline
      preload="metadata"
      aria-hidden="true"
      className="block aspect-video w-full object-cover"
    />
  );
};
