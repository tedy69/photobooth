import { encodeSvgDataUrl } from "@/lib/sanitize-svg";

export interface Background {
  id: string;
  name: string;
  type: "color" | "gradient" | "pattern" | "texture" | "image";
  value: string;
  preview: string;
  category: "solid" | "gradient" | "pattern" | "texture" | "frame";
}

export interface Frame {
  id: string;
  name: string;
  src: string;
  preview: string;
  category: "border" | "decorative" | "theme";
}

function makeFrameUrl(svg: string): string {
  return encodeSvgDataUrl(svg);
}

export const backgrounds: Background[] = [
  // Solid Colors (original 6 preserved + studio neutrals)
  {
    id: "white",
    name: "White",
    type: "color",
    value: "#ffffff",
    preview: "#ffffff",
    category: "solid",
  },
  {
    id: "pink-soft",
    name: "Soft Pink",
    type: "color",
    value: "#fce7f3",
    preview: "#fce7f3",
    category: "solid",
  },
  {
    id: "blue-soft",
    name: "Soft Blue",
    type: "color",
    value: "#dbeafe",
    preview: "#dbeafe",
    category: "solid",
  },
  {
    id: "yellow-soft",
    name: "Soft Yellow",
    type: "color",
    value: "#fef3c7",
    preview: "#fef3c7",
    category: "solid",
  },
  {
    id: "green-soft",
    name: "Soft Green",
    type: "color",
    value: "#d1fae5",
    preview: "#d1fae5",
    category: "solid",
  },
  {
    id: "purple-soft",
    name: "Soft Purple",
    type: "color",
    value: "#e9d5ff",
    preview: "#e9d5ff",
    category: "solid",
  },
  {
    id: "warm-paper",
    name: "Warm Paper",
    type: "color",
    value: "#f5f3ec",
    preview: "#f5f3ec",
    category: "solid",
  },
  {
    id: "charcoal",
    name: "Charcoal",
    type: "color",
    value: "#20231f",
    preview: "#20231f",
    category: "solid",
  },
  {
    id: "citron",
    name: "Citron",
    type: "color",
    value: "#e4ee81",
    preview: "#e4ee81",
    category: "solid",
  },
  {
    id: "terracotta",
    name: "Terracotta",
    type: "color",
    value: "#f3d5c0",
    preview: "#f3d5c0",
    category: "solid",
  },

  // Gradients (original 4 preserved + curated studio gradients)
  {
    id: "sunset",
    name: "Sunset",
    type: "gradient",
    value: "linear-gradient(135deg, #ff9a9e 0%, #fecfef 50%, #fecfef 100%)",
    preview: "linear-gradient(135deg, #ff9a9e 0%, #fecfef 50%, #fecfef 100%)",
    category: "gradient",
  },
  {
    id: "ocean",
    name: "Ocean",
    type: "gradient",
    value: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    preview: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    category: "gradient",
  },
  {
    id: "rainbow",
    name: "Rainbow",
    type: "gradient",
    value:
      "linear-gradient(135deg, #ff9a9e 0%, #fecfef 25%, #fecfef 50%, #a8edea 75%, #fed6e3 100%)",
    preview:
      "linear-gradient(135deg, #ff9a9e 0%, #fecfef 25%, #fecfef 50%, #a8edea 75%, #fed6e3 100%)",
    category: "gradient",
  },
  {
    id: "cosmic",
    name: "Cosmic",
    type: "gradient",
    value: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    preview: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    category: "gradient",
  },
  {
    id: "seoul-dawn",
    name: "Seoul Dawn",
    type: "gradient",
    value: "linear-gradient(135deg, #fdfbfb 0%, #ebedee 50%, #fce7f3 100%)",
    preview: "linear-gradient(135deg, #fdfbfb 0%, #ebedee 50%, #fce7f3 100%)",
    category: "gradient",
  },
  {
    id: "midnight-film",
    name: "Midnight Film",
    type: "gradient",
    value: "linear-gradient(135deg, #1f2421 0%, #3a403a 100%)",
    preview: "linear-gradient(135deg, #1f2421 0%, #3a403a 100%)",
    category: "gradient",
  },

  // Patterns & Textures
  {
    id: "polka-dots",
    name: "Polka Dots",
    type: "pattern",
    value:
      "radial-gradient(circle at 25% 25%, #fce7f3 2px, transparent 2px), radial-gradient(circle at 75% 75%, #fce7f3 2px, transparent 2px)",
    preview:
      "radial-gradient(circle at 25% 25%, #fce7f3 2px, transparent 2px), radial-gradient(circle at 75% 75%, #fce7f3 2px, transparent 2px)",
    category: "pattern",
  },
  {
    id: "stripes",
    name: "Stripes",
    type: "pattern",
    value:
      "repeating-linear-gradient(45deg, #f8fafc 0px, #f8fafc 10px, #e2e8f0 10px, #e2e8f0 20px)",
    preview:
      "repeating-linear-gradient(45deg, #f8fafc 0px, #f8fafc 10px, #e2e8f0 10px, #e2e8f0 20px)",
    category: "pattern",
  },
  {
    id: "grid",
    name: "Notebook Grid",
    type: "pattern",
    value:
      "linear-gradient(#e4e4dc 1px, transparent 1px), linear-gradient(90deg, #e4e4dc 1px, transparent 1px)",
    preview:
      "repeating-linear-gradient(0deg, #f5f3ec 0px, #f5f3ec 14px, #d9d9ce 14px, #d9d9ce 15px)",
    category: "pattern",
  },
  {
    id: "paper",
    name: "Cotton Paper",
    type: "texture",
    value: "#f3efe4",
    preview: "linear-gradient(135deg, #f5f3ec 0%, #ece7d9 100%)",
    category: "texture",
  },
  {
    id: "film-grain",
    name: "Darkroom Matte",
    type: "texture",
    value: "#252923",
    preview: "linear-gradient(135deg, #252923 0%, #1b1e1a 100%)",
    category: "texture",
  },
];

export const frames: Frame[] = [
  {
    id: "none",
    name: "None",
    src: "",
    preview: "",
    category: "border",
  },
  {
    id: "polaroid",
    name: "Polaroid",
    src: makeFrameUrl(`
      <svg width="400" height="500" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="2" dy="4" stdDeviation="3" flood-color="rgba(0,0,0,0.28)"/>
          </filter>
        </defs>
        <rect x="0" y="0" width="400" height="500" fill="white" rx="8" filter="url(#shadow)"/>
        <rect x="20" y="20" width="360" height="360" fill="transparent" stroke="#e5e5e5" stroke-width="1"/>
      </svg>
    `),
    preview: makeFrameUrl(`
      <svg width="60" height="75" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="60" height="75" fill="white" rx="2"/>
        <rect x="3" y="3" width="54" height="54" fill="transparent" stroke="#e5e5e5" stroke-width="1"/>
      </svg>
    `),
    category: "border",
  },
  {
    id: "vintage",
    name: "Vintage",
    src: makeFrameUrl(`
      <svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="vintagePattern" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill="#8b4513"/>
            <rect x="0" y="0" width="10" height="10" fill="#a0522d"/>
            <rect x="10" y="10" width="10" height="10" fill="#a0522d"/>
          </pattern>
        </defs>
        <rect x="0" y="0" width="400" height="400" fill="url(#vintagePattern)"/>
        <rect x="30" y="30" width="340" height="340" fill="transparent" stroke="#654321" stroke-width="8"/>
        <rect x="20" y="20" width="360" height="360" fill="transparent" stroke="#8b4513" stroke-width="4"/>
      </svg>
    `),
    preview: makeFrameUrl(`
      <svg width="60" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="60" height="60" fill="#8b4513"/>
        <rect x="5" y="5" width="50" height="50" fill="transparent" stroke="#654321" stroke-width="2"/>
      </svg>
    `),
    category: "decorative",
  },
  {
    id: "gold",
    name: "Gold Frame",
    src: makeFrameUrl(`
      <svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#ffd700;stop-opacity:1" />
            <stop offset="50%" style="stop-color:#ffed4e;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#b8860b;stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="400" height="400" fill="url(#goldGrad)" rx="20"/>
        <rect x="30" y="30" width="340" height="340" fill="transparent" stroke="#b8860b" stroke-width="4"/>
        <rect x="20" y="20" width="360" height="360" fill="transparent" stroke="#ffd700" stroke-width="2"/>
      </svg>
    `),
    preview: makeFrameUrl(`
      <svg width="60" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="60" height="60" fill="#ffd700" rx="3"/>
        <rect x="5" y="5" width="50" height="50" fill="transparent" stroke="#b8860b" stroke-width="1"/>
      </svg>
    `),
    category: "decorative",
  },
  {
    id: "korean-minimal",
    name: "Korean Minimal",
    src: makeFrameUrl(`
      <svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
        <rect x="6" y="6" width="388" height="388" fill="none" stroke="#20231f" stroke-width="2" rx="4"/>
      </svg>
    `),
    preview: "",
    category: "theme",
  },
  {
    id: "film-negative",
    name: "Film Negative",
    src: makeFrameUrl(`
      <svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="400" height="400" fill="#1b1d1a"/>
        <g fill="#f5f3ec" opacity="0.85">
          <rect x="8" y="18" width="12" height="18" rx="2"/>
          <rect x="8" y="58" width="12" height="18" rx="2"/>
          <rect x="8" y="98" width="12" height="18" rx="2"/>
          <rect x="8" y="138" width="12" height="18" rx="2"/>
          <rect x="8" y="178" width="12" height="18" rx="2"/>
          <rect x="8" y="218" width="12" height="18" rx="2"/>
          <rect x="8" y="258" width="12" height="18" rx="2"/>
          <rect x="8" y="298" width="12" height="18" rx="2"/>
          <rect x="8" y="338" width="12" height="18" rx="2"/>
          <rect x="380" y="18" width="12" height="18" rx="2"/>
          <rect x="380" y="58" width="12" height="18" rx="2"/>
          <rect x="380" y="98" width="12" height="18" rx="2"/>
          <rect x="380" y="138" width="12" height="18" rx="2"/>
          <rect x="380" y="178" width="12" height="18" rx="2"/>
          <rect x="380" y="218" width="12" height="18" rx="2"/>
          <rect x="380" y="258" width="12" height="18" rx="2"/>
          <rect x="380" y="298" width="12" height="18" rx="2"/>
          <rect x="380" y="338" width="12" height="18" rx="2"/>
        </g>
      </svg>
    `),
    preview: "",
    category: "theme",
  },
  {
    id: "scrapbook",
    name: "Scrapbook",
    src: makeFrameUrl(`
      <svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
        <rect x="8" y="8" width="384" height="384" fill="none" stroke="#8b7355" stroke-width="2" stroke-dasharray="10 6"/>
        <rect x="16" y="16" width="368" height="368" fill="none" stroke="#c8b89a" stroke-width="1"/>
      </svg>
    `),
    preview: "",
    category: "decorative",
  },
  {
    id: "magazine",
    name: "Magazine",
    src: makeFrameUrl(`
      <svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
        <rect x="10" y="10" width="380" height="380" fill="none" stroke="#20231f" stroke-width="4"/>
        <line x1="20" y1="54" x2="380" y2="54" stroke="#20231f" stroke-width="1.5"/>
      </svg>
    `),
    preview: "",
    category: "theme",
  },
  {
    id: "wedding",
    name: "Wedding",
    src: makeFrameUrl(`
      <svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
        <rect x="12" y="12" width="376" height="376" fill="none" stroke="#c8a97e" stroke-width="2"/>
        <rect x="20" y="20" width="360" height="360" fill="none" stroke="#c8a97e" stroke-width="1"/>
      </svg>
    `),
    preview: "",
    category: "theme",
  },
];
