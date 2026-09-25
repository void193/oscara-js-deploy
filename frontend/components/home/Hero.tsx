"use client";

import { useEffect, useRef, useState } from "react";
import { motion, type Variants } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { FloatingDiamonds } from "@/components/ui/FloatingDiamonds";

const ease = [0.22, 1, 0.36, 1] as const;
const revealEase = [0.16, 1, 0.3, 1] as const;

const reveal: Variants = {
  hidden: { opacity: 0, y: 28 },
  shown: { opacity: 1, y: 0 },
};

// Same entrance as `reveal`, plus a slow white-to-gold-to-white color pulse
// for the hero headline. The array starts and ends on the same color so the
// infinite loop has no visible seam.
const revealWithGoldPulse: Variants = {
  hidden: { opacity: 0, y: 28, color: "#f4efe4" },
  shown: { opacity: 1, y: 0, color: ["#f4efe4", "#eabe3a", "#f4efe4"] },
};

// Video plays at 65% speed (a 35% slowdown) for a more cinematic feel —
// this only changes playback rate, so the source quality is untouched.
const VIDEO_PLAYBACK_RATE = 0.65;
const TEXT_REVEAL_DELAY_MS = 2400;

function useDelay(base: number) {
  return { duration: 1.6, delay: base, ease: revealEase };
}

export function Hero({ heroImage, heroVideoUrl }: { heroImage: string; heroVideoUrl?: string | null }) {
  const videoSrc = heroVideoUrl || "/video/hero-bg.mp4";
  // The mobile variant is generated on the fly by Cloudinary via a w_854
  // resize transformation inserted into the URL — not a separately
  // pre-transcoded file (see app/api/admin/upload/route.ts; local ffmpeg
  // transcoding was removed since Render's free-tier CPU is far too
  // throttled for it). Non-Cloudinary sources (e.g. the bundled default
  // background video) have no smaller variant, so <source media> just
  // points both sizes at the same file for those.
  const mobileVideoSrc = videoSrc.includes("res.cloudinary.com/")
    ? videoSrc.replace("/upload/", "/upload/w_854/")
    : videoSrc;
  const [revealed, setRevealed] = useState(false);
  const [skipVideo, setSkipVideo] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setRevealed(true), TEXT_REVEAL_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    // Respect a device/connection that's explicitly asking for less: no
    // point spending bandwidth and GPU decode time on background video for
    // someone who has turned on Data Saver, is on a 2G/3G connection, or
    // has told their OS they don't want motion — the poster image already
    // carries the same scene.
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const slowConnection = conn?.saveData || conn?.effectiveType === "slow-2g" || conn?.effectiveType === "2g";
    if (motionQuery.matches || slowConnection) {
      setSkipVideo(true);
      // Nothing for <LoadingScreen> to wait for in this case — let it lift
      // on its own timer instead of sitting through MAX_WAIT_FOR_VIDEO_MS.
      window.dispatchEvent(new Event("hero-video-ready"));
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || skipVideo) return;
    video.playbackRate = VIDEO_PLAYBACK_RATE;
    const onLoaded = () => {
      video.playbackRate = VIDEO_PLAYBACK_RATE;
    };
    // Tells <LoadingScreen> the video is actually ready to play, instead of
    // the loading screen lifting on a fixed timer regardless — on a cold
    // cache the video (several MB) can still be buffering well past that
    // timer, which used to leave the poster image showing underneath.
    const onReady = () => window.dispatchEvent(new Event("hero-video-ready"));
    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("canplay", onReady);
    if (video.readyState >= 3) onReady(); // already buffered by the time this attaches

    // The `autoPlay` attribute isn't honored reliably everywhere (mobile
    // data-saver modes, some in-app/embedded browser webviews) even when
    // muted+playsInline — when it's silently skipped the video just sits on
    // its poster frame, which is indistinguishable from a static photo. A
    // programmatic play() is a broader-supported second attempt; retry once
    // more on canplay in case the first attempt fired before enough of the
    // video had buffered to actually start.
    const tryPlay = () => { video.play().catch(() => {}); };
    tryPlay();
    video.addEventListener("canplay", tryPlay);
    return () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("canplay", onReady);
      video.removeEventListener("canplay", tryPlay);
    };
  }, [skipVideo]);

  return (
    <section className="relative flex h-[100svh] min-h-[640px] w-full items-end overflow-hidden bg-ink-950">
      <div className="absolute inset-0">
        {skipVideo ? (
          // Reduced-motion / data-saver / slow-connection path — no <video>
          // in the DOM at all, so nothing gets requested or decoded. The
          // poster carries the same scene as a plain background image.
          heroImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={heroImage} alt="" className="h-full w-full object-cover" />
          )
        ) : (
          <video
            key={videoSrc}
            ref={videoRef}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster={heroImage || undefined}
            className="h-full w-full object-cover"
            style={{ willChange: "transform" }}
          >
            {/* Matched only below 768px — a phone/low-end device downloads a
                file roughly a quarter the size of the desktop one instead of
                the same 1080p asset. Falls through to the source below if a
                given upload has no mobile variant (see the upload route). */}
            <source src={mobileVideoSrc} type="video/mp4" media="(max-width: 768px)" />
            <source src={videoSrc} type="video/mp4" />
          </video>
        )}
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: revealed ? 1 : 0 }}
        transition={{ duration: 1.2, ease }}
        className="absolute inset-0"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950/60 via-transparent to-ink-950" />
        <FloatingDiamonds />
      </motion.div>

      <motion.svg
        initial={{ opacity: 0 }}
        animate={{ opacity: revealed ? 0.4 : 0 }}
        transition={{ duration: 1, ease }}
        className="pointer-events-none absolute right-8 top-28 hidden md:block"
        width="140"
        height="140"
        viewBox="0 0 140 140"
      >
        <rect x="30" y="30" width="80" height="80" transform="rotate(45 70 70)" fill="none" stroke="#eabe3a" strokeWidth="0.75" />
      </motion.svg>

      <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-20 md:px-10 md:pb-28">
        <motion.div
          variants={reveal}
          initial="hidden"
          animate={revealed ? "shown" : "hidden"}
          transition={useDelay(0)}
          className="flex items-center gap-3"
        >
          <motion.span
            initial={{ width: 0 }}
            animate={{ width: revealed ? 32 : 0 }}
            transition={{ duration: 1.4, delay: 0.35, ease: revealEase }}
            className="h-px bg-gold-400"
          />
          <h1 className="text-xs uppercase tracking-widest2 text-gold-300 font-sans">
            Ojaskaraa Builders
            {/* Visually hidden (not display:none — screen readers still read
                it), so the styled "Ojaskaraa Builders" label above stays
                exactly as designed while the page's one real <h1> also
                carries the keyword-rich context search engines look for
                there. This is the same technique as an icon button's
                sr-only label — additive context, not hidden keyword
                stuffing, since nothing here is invisible to the assistive
                tech it's written for. */}
            <span className="sr-only"> — Construction Company &amp; Civil Engineers in Chitwan &amp; Kathmandu, Nepal</span>
          </h1>
        </motion.div>

        <div className="relative mt-6 overflow-hidden">
          <motion.div
            variants={revealWithGoldPulse}
            initial="hidden"
            animate={revealed ? "shown" : "hidden"}
            transition={{
              ...useDelay(0.25),
              color: { duration: 3.5, delay: 0.25 + 1.6, repeat: Infinity, ease: "easeInOut" },
            }}
            className="font-display text-[2.75rem] font-light leading-[1.02] sm:text-6xl md:text-7xl lg:text-8xl xl:text-[6.5rem]"
          >
            We Create
          </motion.div>
        </div>
        <div className="relative overflow-hidden">
          <motion.div
            variants={revealWithGoldPulse}
            initial="hidden"
            animate={revealed ? "shown" : "hidden"}
            transition={{
              ...useDelay(0.5),
              color: { duration: 3.5, delay: 0.5 + 1.6, repeat: Infinity, ease: "easeInOut" },
            }}
            className="font-display text-[2.75rem] font-light leading-[1.02] sm:text-6xl md:text-7xl lg:text-8xl xl:text-[6.5rem]"
          >
            the Future.
          </motion.div>
        </div>

        <motion.div
          variants={reveal}
          initial="hidden"
          animate={revealed ? "shown" : "hidden"}
          transition={useDelay(0.85)}
          className="mt-10 flex flex-wrap gap-4"
        >
          <Button href="/contact" variant="solid">
            Get Free Consultation
          </Button>
        </motion.div>
      </div>

      {revealed && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.6 }}
          className="absolute bottom-8 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 sm:flex"
        >
          <span className="text-[10px] uppercase tracking-widest2 text-bone/50">Scroll</span>
          <span className="h-10 w-px bg-gradient-to-b from-gold-400 to-transparent" />
        </motion.div>
      )}
    </section>
  );
}
