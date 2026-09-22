"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { LionMark } from "./LionMark";

const ease = [0.22, 1, 0.36, 1] as const;
const DIAMOND_PERIMETER = 4 * 160; // perimeter of the 160x160 rect path (rotate() doesn't change path length)

const MIN_VISIBLE_MS = 1500;
// On the home page, the hero background video needs to actually be ready to
// play before this lifts — otherwise its poster image (an unrelated project
// photo) is left showing underneath for however long the video takes to
// buffer on a cold cache. Capped so a slow/failed video load can't hold the
// whole site hostage.
const MAX_WAIT_FOR_VIDEO_MS = 4000;

export function LoadingScreen() {
  const pathname = usePathname();
  const initialPathname = useRef(pathname);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const isHome = initialPathname.current === "/";
    let minTimeElapsed = false;
    let videoReady = !isHome;
    let resolved = false;

    function tryHide() {
      if (!resolved && minTimeElapsed && videoReady) {
        resolved = true;
        setVisible(false);
      }
    }

    const minTimer = setTimeout(() => {
      minTimeElapsed = true;
      tryHide();
    }, MIN_VISIBLE_MS);

    const maxTimer = isHome
      ? setTimeout(() => {
          videoReady = true;
          tryHide();
        }, MAX_WAIT_FOR_VIDEO_MS)
      : null;

    function onVideoReady() {
      videoReady = true;
      tryHide();
    }
    if (isHome) window.addEventListener("hero-video-ready", onVideoReady);

    return () => {
      clearTimeout(minTimer);
      if (maxTimer) clearTimeout(maxTimer);
      if (isHome) window.removeEventListener("hero-video-ready", onVideoReady);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-950"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 0.45, scale: 1 }}
            transition={{ duration: 1.2, ease }}
            className="absolute h-[300px] w-[300px] rounded-full blur-[60px]"
            style={{
              background:
                "radial-gradient(circle, rgba(234,190,58,0.5) 0%, rgba(79,41,128,0.35) 45%, transparent 72%)",
            }}
          />

          <motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
            className="relative flex items-center justify-center"
          >
            <svg width="260" height="260" viewBox="0 0 260 260" className="absolute">
              <motion.rect
                x="50"
                y="50"
                width="160"
                height="160"
                transform="rotate(45 130 130)"
                fill="none"
                stroke="#eabe3a"
                strokeWidth="1"
                strokeDasharray={DIAMOND_PERIMETER}
                initial={{ strokeDashoffset: DIAMOND_PERIMETER }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 1.1, ease, delay: 0.15 }}
              />
              <motion.g
                animate={{ rotate: 360 }}
                style={{ transformOrigin: "130px 130px" }}
                transition={{ duration: 14, ease: "linear", repeat: Infinity }}
              >
                <rect
                  x="50"
                  y="50"
                  width="160"
                  height="160"
                  transform="rotate(45 130 130)"
                  fill="none"
                  stroke="#eabe3a"
                  strokeWidth="0.5"
                  opacity="0.4"
                />
              </motion.g>
            </svg>
            <LionMark size={168} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
