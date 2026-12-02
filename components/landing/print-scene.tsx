"use client";

import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";

const prints = [
  {
    style: "strip",
    src: "/previews/classic.jpg",
    width: 227,
    height: 680,
    alt: "A white four-cut strip with four portraits",
  },
  {
    style: "film",
    src: "/previews/film.jpg",
    width: 227,
    height: 680,
    alt: "A black film strip with four portraits",
  },
  {
    style: "instant",
    src: "/previews/instant.jpg",
    width: 510,
    height: 680,
    alt: "An instant print of a woman with small flowers on her cheeks",
  },
] as const;

export default function PrintScene() {
  const reducedMotion = useReducedMotion();

  return (
    <figure
      className="print-scene"
      aria-label="Sample prints made with Photobooth"
    >
      <LazyMotion features={domAnimation}>
        {prints.map(({ style, src, width, height, alt }, index) => (
          <m.div
            key={style}
            className={`print-piece print-piece-${style}`}
            initial={false}
            animate={reducedMotion ? undefined : { y: [10 - index * 3, 0] }}
            whileHover={reducedMotion ? undefined : { y: -5 }}
            transition={{ duration: 0.42, ease: "easeOut" }}
          >
            <img
              src={src}
              alt={alt}
              width={width}
              height={height}
              fetchPriority={style === "instant" ? "high" : undefined}
            />
          </m.div>
        ))}
      </LazyMotion>
    </figure>
  );
}
