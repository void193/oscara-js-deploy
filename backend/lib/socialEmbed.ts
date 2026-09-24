export type SocialEmbed = { src: string; aspect: "square" | "tall" | "wide" };

const SHORT_LINK_HOSTS = ["vm.tiktok.com", "vt.tiktok.com", "fb.watch"];

/**
 * People almost always share the short link their phone's share sheet gives
 * them (vm.tiktok.com/..., fb.watch/...), not the canonical post URL — and a
 * short link's code is opaque, so getSocialEmbed can't pattern-match it.
 * Follow the redirect once at save time and store the real URL instead, so
 * embedding works for what people actually paste in.
 */
export async function resolveEmbeddableUrl(url: string): Promise<string> {
  let host: string;
  let pathname: string;
  try {
    const parsed = new URL(url);
    host = parsed.hostname.replace(/^www\./, "");
    pathname = parsed.pathname;
  } catch {
    return url;
  }
  // Facebook's mobile share-sheet link (facebook.com/share/r/<code>/ for
  // reels, /share/p/<code>/ for posts) is a short link too, just served
  // from the same host as canonical post URLs rather than a distinct one
  // like fb.watch — so it needs its own path-based check instead of the
  // plain host list below.
  const isFacebookShareLink = host === "facebook.com" && pathname.startsWith("/share/");
  if (!SHORT_LINK_HOSTS.includes(host) && !isFacebookShareLink) return url;

  try {
    const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(5000) });
    return res.url || url;
  } catch {
    return url;
  }
}

/**
 * Builds a direct iframe embed for a public Instagram/TikTok/Facebook post URL,
 * using each platform's official embed endpoint (no API key needed).
 * Returns null if the URL doesn't look like a single post/reel/video we can embed.
 */
export function getSocialEmbed(platform: string, url: string | null | undefined): SocialEmbed | null {
  if (!url) return null;

  try {
    if (platform === "INSTAGRAM") {
      const match = url.match(/instagram\.com\/(p|reel|tv)\/([^/?#]+)/i);
      if (!match) return null;
      const [, kind, code] = match;
      return { src: `https://www.instagram.com/${kind}/${code}/embed`, aspect: "tall" };
    }

    if (platform === "TIKTOK") {
      const match = url.match(/\/video\/(\d+)/);
      if (!match) return null;
      return { src: `https://www.tiktok.com/embed/v2/${match[1]}`, aspect: "tall" };
    }

    if (platform === "FACEBOOK") {
      // Facebook's video.php plugin bakes in its own "More Videos" panel on
      // pause, with no documented parameter to turn it off — playing inline
      // at all means accepting that panel as part of Facebook's player.
      const isVideo = /\/(reel|videos|watch)\/[\w.?=&/-]*\d/i.test(url);
      const isPost = /\/(posts|photos|permalink)\//i.test(url) || /story_fbid=/i.test(url);
      if (!isVideo && !isPost) return null;

      const plugin = isVideo ? "video.php" : "post.php";
      const href = encodeURIComponent(url);
      return {
        src: `https://www.facebook.com/plugins/${plugin}?href=${href}&show_text=false&width=400`,
        aspect: isVideo ? "tall" : "wide",
      };
    }
  } catch {
    return null;
  }

  return null;
}
