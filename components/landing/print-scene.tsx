"use client";

import { LazyMotion, MotionConfig, domAnimation, m } from "motion/react";

export default function PrintScene() {
  return (
    <figure
      className="print-scene"
      aria-label="Sample prints made in Photo Booth"
    >
      <LazyMotion features={domAnimation}>
        <MotionConfig reducedMotion="user" transition={{ duration: 0.55 }}>
          <m.div
            className="print-piece print-piece-film"
            initial={false}
            whileHover={{ y: -5 }}
          >
            <img
              src="/previews/film.jpg"
              alt=""
              width="227"
              height="680"
              fetchPriority="high"
            />
          </m.div>
          <m.div
            className="print-piece print-piece-instant"
            initial={false}
            whileHover={{ y: -5 }}
          >
            <img
              src="/previews/instant.jpg"
              alt=""
              width="510"
              height="680"
              fetchPriority="high"
            />
          </m.div>
          <m.div
            className="print-piece print-piece-strip"
            initial={false}
            whileHover={{ y: -5 }}
          >
            <img src="/previews/korean.jpg" alt="" width="227" height="680" />
          </m.div>
        </MotionConfig>
      </LazyMotion>
      <figcaption>Photobooth sample prints</figcaption>
    </figure>
  );
}
