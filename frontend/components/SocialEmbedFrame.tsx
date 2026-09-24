"use client";

import { useEffect, useRef, useState } from "react";

// TikTok's embed page is noticeably heavier than Instagram's/Facebook's —
// its full player bundle can still be settling well past 8s on an average
// connection, which was tripping this timeout before the iframe ever got a
// chance to finish, silently swapping in the thumbnail fallback instead.
const LOAD_TIMEOUT_MS = 15000;

/**
 * Wraps a platform's embed iframe with a timeout-based fallback: if the
 * iframe never fires `load` (blocked by an ad/tracker blocker, the post was
 * deleted/made private, a platform outage), it swaps to `fallback` — the
 * same "open in app" thumbnail card already used for non-embeddable posts —
 * instead of leaving a permanently blank box. `onLoad` firing isn't a
 * perfect signal (a blocker can still let the frame "load" an empty response)
 * but it's the only cross-origin-safe one available, paired with a timeout
 * for the case where the request never completes at all.
 */
export function SocialEmbedFrame({
  src,
  aspect,
  fallback,
}: {
  src: string;
  aspect: "square" | "tall" | "wide";
  fallback: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const loadedRef = useRef(false);

  useEffect(() => {
    loadedRef.current = false;
    setFailed(false);
    const t = setTimeout(() => {
      if (!loadedRef.current) setFailed(true);
    }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [src]);

  if (failed) return <>{fallback}</>;

  // Matches the aspect ratios the thumbnail-fallback cards already use, so
  // swapping between the two states never jumps the card's height.
  const aspectClass = aspect === "tall" ? "aspect-[9/16]" : "aspect-[4/5]";

  return (
    <div className={`relative w-full overflow-hidden bg-black ${aspectClass}`}>
      <iframe
        src={src}
        loading="lazy"
        // Matches Meta's own documented embed snippet exactly — missing
        // "web-share" in particular left Facebook's own in-player UI (e.g.
        // the "More Videos" panel it shows on pause) silently non-functional,
        // since its internal click handling depends on that permission.
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
        allowFullScreen
        title="Social media post"
        onLoad={() => {
          loadedRef.current = true;
        }}
        className="absolute inset-0 h-full w-full border-0"
      />
    </div>
  );
}
