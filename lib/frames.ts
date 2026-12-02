import { encodeSvgDataUrl } from "@/lib/sanitize-svg";

export type StickerCategory =
  | "all"
  | "love"
  | "celebration"
  | "cute"
  | "vintage"
  | "nature"
  | "travel"
  | "seasonal"
  | "wedding"
  | "birthday"
  | "graduation"
  | "minimal"
  | "handwritten"
  | "scrapbook"
  | "photography"
  | "sparkles";

export interface Sticker {
  id: string;
  name: string;
  src: string;
  category: StickerCategory;
  tags: string[];
  isCustom?: boolean;
}

function createSVGDataURL(svgContent: string): string {
  return encodeSvgDataUrl(
    svgContent.replace("<svg ", '<svg width="100" height="100" '),
  );
}

export const stickerSVGs = {
  sunglasses: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="glassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#333;stop-opacity:0.8" />
          <stop offset="100%" style="stop-color:#000;stop-opacity:0.9" />
        </linearGradient>
      </defs>
      <path d="M15 35 Q20 30 30 30 L45 30 Q50 25 55 30 L70 30 Q75 30 80 35 Q85 40 80 50 Q75 55 65 55 L55 55 Q50 60 45 55 L35 55 Q25 55 20 50 Q15 40 15 35 Z" fill="#2c2c2c" stroke="#000" stroke-width="2"/>
      <ellipse cx="32" cy="42" rx="12" ry="8" fill="url(#glassGrad)" opacity="0.8"/>
      <ellipse cx="68" cy="42" rx="12" ry="8" fill="url(#glassGrad)" opacity="0.8"/>
      <rect x="44" y="40" width="12" height="4" rx="2" fill="#2c2c2c"/>
      <ellipse cx="28" cy="38" rx="3" ry="2" fill="#fff" opacity="0.6"/>
      <ellipse cx="64" cy="38" rx="3" ry="2" fill="#fff" opacity="0.6"/>
    </svg>
  `),
  mustache: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 50 Q25 45 35 47 Q45 48 50 45 Q55 48 65 47 Q75 45 80 50 Q75 55 65 53 Q55 52 50 55 Q45 52 35 53 Q25 55 20 50 Z" fill="#2c1810" stroke="#1a0f08" stroke-width="1"/>
      <path d="M22 48 Q27 46 32 47 Q42 48 48 46" fill="none" stroke="#4a3020" stroke-width="1" opacity="0.6"/>
    </svg>
  `),
  crown: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="crownGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#ffd700;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#ffb347;stop-opacity:1" />
        </linearGradient>
      </defs>
      <rect x="20" y="60" width="60" height="8" fill="url(#crownGrad)" stroke="#e6b800" stroke-width="1"/>
      <polygon points="25,60 35,35 40,60" fill="url(#crownGrad)" stroke="#e6b800" stroke-width="1"/>
      <polygon points="40,60 50,25 60,60" fill="url(#crownGrad)" stroke="#e6b800" stroke-width="1"/>
      <polygon points="60,60 70,35 75,60" fill="url(#crownGrad)" stroke="#e6b800" stroke-width="1"/>
      <circle cx="30" cy="45" r="3" fill="#ff6b6b"/>
      <circle cx="50" cy="35" r="4" fill="#4ecdc4"/>
      <circle cx="70" cy="45" r="3" fill="#45b7d1"/>
      <rect x="22" y="62" width="56" height="2" fill="#ffed4e"/>
    </svg>
  `),
  heart: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="heartGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#ff6b9d;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#ff1744;stop-opacity:1" />
        </linearGradient>
      </defs>
      <path d="M50 75 Q35 60 25 45 Q20 35 25 25 Q35 20 45 30 Q50 35 50 35 Q50 35 55 30 Q65 20 75 25 Q80 35 75 45 Q65 60 50 75 Z" fill="url(#heartGrad)" stroke="#d50000" stroke-width="1"/>
      <ellipse cx="42" cy="35" rx="6" ry="4" fill="#ffb3ba" opacity="0.6"/>
    </svg>
  `),
  star: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="starGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#ffeb3b;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#ffc107;stop-opacity:1" />
        </linearGradient>
      </defs>
      <polygon points="50,15 58,35 80,35 62,50 70,70 50,58 30,70 38,50 20,35 42,35" fill="url(#starGrad)" stroke="#ff8f00" stroke-width="1"/>
      <polygon points="50,20 55,32 65,32 57,40 60,52 50,46 40,52 43,40 35,32 45,32" fill="#fff9c4" opacity="0.6"/>
    </svg>
  `),
  bowtie: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 40 Q15 45 15 50 Q15 55 20 60 Q30 58 35 50 Q30 42 20 40 Z" fill="#8b0000" stroke="#5c0000" stroke-width="1"/>
      <path d="M80 40 Q85 45 85 50 Q85 55 80 60 Q70 58 65 50 Q70 42 80 40 Z" fill="#8b0000" stroke="#5c0000" stroke-width="1"/>
      <rect x="45" y="45" width="10" height="10" rx="2" fill="#2c2c2c" stroke="#000" stroke-width="1"/>
    </svg>
  `),
  speechBubble: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="50" cy="40" rx="30" ry="20" fill="#ffffff" stroke="#ddd" stroke-width="2"/>
      <path d="M35 55 Q30 65 25 70 Q35 65 40 58 Z" fill="#ffffff" stroke="#ddd" stroke-width="2"/>
      <line x1="35" y1="35" x2="65" y2="35" stroke="#666" stroke-width="2" stroke-linecap="round"/>
      <line x1="35" y1="42" x2="60" y2="42" stroke="#666" stroke-width="2" stroke-linecap="round"/>
      <line x1="35" y1="49" x2="55" y2="49" stroke="#666" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `),
  hat: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="50" cy="65" rx="35" ry="8" fill="#1a1a1a" stroke="#000" stroke-width="1"/>
      <path d="M25 65 Q25 40 30 35 Q35 30 50 30 Q65 30 70 35 Q75 40 75 65 Z" fill="#3a3a3a" stroke="#000" stroke-width="1"/>
      <rect x="25" y="58" width="50" height="7" fill="#8b0000" stroke="#5c0000" stroke-width="1"/>
    </svg>
  `),
  glasses: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="30" cy="45" r="15" fill="none" stroke="#2c2c2c" stroke-width="3"/>
      <circle cx="70" cy="45" r="15" fill="none" stroke="#2c2c2c" stroke-width="3"/>
      <line x1="45" y1="45" x2="55" y2="45" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
      <line x1="15" y1="45" x2="10" y2="48" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
      <line x1="85" y1="45" x2="90" y2="48" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),
  wink: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="35" fill="#ffeb99" stroke="#e6d000" stroke-width="2"/>
      <path d="M35 45 Q40 42 45 45" fill="none" stroke="#333" stroke-width="3" stroke-linecap="round"/>
      <circle cx="65" cy="45" r="4" fill="#333"/>
      <path d="M35 65 Q50 75 65 65" fill="none" stroke="#333" stroke-width="3" stroke-linecap="round"/>
      <circle cx="25" cy="55" r="5" fill="#ff9999" opacity="0.6"/>
    </svg>
  `),
  rainbow: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 60 Q50 20 80 60" fill="none" stroke="#ff0000" stroke-width="4"/>
      <path d="M22 62 Q50 25 78 62" fill="none" stroke="#ff8000" stroke-width="4"/>
      <path d="M24 64 Q50 30 76 64" fill="none" stroke="#ffff00" stroke-width="4"/>
      <path d="M26 66 Q50 35 74 66" fill="none" stroke="#00ff00" stroke-width="4"/>
      <path d="M28 68 Q50 40 72 68" fill="none" stroke="#0080ff" stroke-width="4"/>
      <path d="M30 70 Q50 45 70 70" fill="none" stroke="#8000ff" stroke-width="4"/>
      <ellipse cx="20" cy="60" rx="8" ry="5" fill="#fff" stroke="#ddd" stroke-width="1"/>
      <ellipse cx="80" cy="60" rx="8" ry="5" fill="#fff" stroke="#ddd" stroke-width="1"/>
    </svg>
  `),
  peace: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="25" fill="#4ecdc4" stroke="#2c5530" stroke-width="3"/>
      <line x1="50" y1="25" x2="50" y2="75" stroke="#2c5530" stroke-width="3"/>
      <line x1="50" y1="50" x2="32" y2="68" stroke="#2c5530" stroke-width="3"/>
      <line x1="50" y1="50" x2="68" y2="68" stroke="#2c5530" stroke-width="3"/>
    </svg>
  `),
  lightning: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <path d="M45 15 L35 45 L50 45 L40 85 L65 45 L50 45 L60 15 Z" fill="#ffeb3b" stroke="#e65100" stroke-width="2"/>
    </svg>
  `),
  diamond: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <polygon points="50,20 35,40 50,80 65,40" fill="#bbdefb" stroke="#1976d2" stroke-width="2"/>
      <line x1="35" y1="40" x2="50" y2="35" stroke="#1976d2" stroke-width="1" opacity="0.7"/>
      <line x1="65" y1="40" x2="50" y2="35" stroke="#1976d2" stroke-width="1" opacity="0.7"/>
    </svg>
  `),
  unicorn: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <polygon points="50,15 45,40 55,40" fill="#ff69b4" stroke="#e91e63" stroke-width="1"/>
      <path d="M47 20 Q52 25 47 30 Q52 35 47 38" fill="none" stroke="#ff1493" stroke-width="2"/>
      <circle cx="40" cy="25" r="2" fill="#ff69b4"/>
      <circle cx="60" cy="30" r="2" fill="#ffd700"/>
    </svg>
  `),
  // Expanded Studio Sticker Collection (original vector SVGs)
  sparkleFour: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <path d="M50 8 L58 42 L92 50 L58 58 L50 92 L42 58 L8 50 L42 42 Z" fill="#e4ee81" stroke="#20231f" stroke-width="2"/>
      <circle cx="24" cy="24" r="4" fill="#fffef9" stroke="#20231f" stroke-width="1.5"/>
    </svg>
  `),
  ribbonBow: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <path d="M50 48 C30 22 10 34 18 52 C24 64 38 58 50 52 C62 58 76 64 82 52 C90 34 70 22 50 48 Z" fill="#f9a8d4" stroke="#831843" stroke-width="2"/>
      <path d="M46 54 L32 82 L42 78 L48 56 M54 54 L68 82 L58 78 L52 56" fill="#f472b6" stroke="#831843" stroke-width="2"/>
      <circle cx="50" cy="50" r="7" fill="#fbcfe8" stroke="#831843" stroke-width="2"/>
    </svg>
  `),
  filmCamera: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <rect x="16" y="30" width="68" height="46" rx="8" fill="#20231f" stroke="#595c54" stroke-width="2"/>
      <rect x="36" y="22" width="28" height="10" rx="3" fill="#41463a"/>
      <circle cx="50" cy="53" r="15" fill="#e4ee81" stroke="#fffef9" stroke-width="3"/>
      <circle cx="50" cy="53" r="8" fill="#20231f"/>
      <circle cx="72" cy="40" r="4" fill="#ff6b6b"/>
    </svg>
  `),
  washiTape: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 36 L88 36 L84 44 L88 52 L84 60 L88 64 L12 64 L16 56 L12 48 L16 42 Z" fill="#e4ee81" fill-opacity="0.88" stroke="#747d3d" stroke-width="1.5"/>
      <line x1="22" y1="45" x2="78" y2="45" stroke="#747d3d" stroke-width="1" stroke-dasharray="4 4"/>
    </svg>
  `),
  clover: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="38" cy="38" r="14" fill="#6ee7b7" stroke="#065f46" stroke-width="2"/>
      <circle cx="62" cy="38" r="14" fill="#6ee7b7" stroke="#065f46" stroke-width="2"/>
      <circle cx="38" cy="60" r="14" fill="#6ee7b7" stroke="#065f46" stroke-width="2"/>
      <circle cx="62" cy="60" r="14" fill="#6ee7b7" stroke="#065f46" stroke-width="2"/>
      <path d="M50 64 Q54 78 62 88" fill="none" stroke="#065f46" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),
  daisy: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <g fill="#fffef9" stroke="#20231f" stroke-width="1.5">
        <ellipse cx="50" cy="24" rx="8" ry="14"/>
        <ellipse cx="50" cy="76" rx="8" ry="14"/>
        <ellipse cx="24" cy="50" rx="14" ry="8"/>
        <ellipse cx="76" cy="50" rx="14" ry="8"/>
        <ellipse cx="32" cy="32" rx="9" ry="9"/>
        <ellipse cx="68" cy="32" rx="9" ry="9"/>
        <ellipse cx="32" cy="68" rx="9" ry="9"/>
        <ellipse cx="68" cy="68" rx="9" ry="9"/>
      </g>
      <circle cx="50" cy="50" r="12" fill="#facc15" stroke="#20231f" stroke-width="2"/>
    </svg>
  `),
  confetti: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <polygon points="20,80 42,26 70,54" fill="#fde047" stroke="#ca8a04" stroke-width="2"/>
      <circle cx="72" cy="24" r="5" fill="#f43f5e"/>
      <circle cx="82" cy="46" r="4" fill="#38bdf8"/>
      <rect x="22" y="22" width="8" height="8" rx="1" fill="#a855f7" transform="rotate(25 26 26)"/>
      <path d="M52 16 Q64 20 68 32" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),
  birthdayCake: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <rect x="22" y="48" width="56" height="32" rx="5" fill="#fbcfe8" stroke="#831843" stroke-width="2"/>
      <path d="M22 58 Q32 66 42 58 Q52 66 62 58 Q72 66 78 58" fill="none" stroke="#fffef9" stroke-width="4"/>
      <rect x="47" y="28" width="6" height="20" fill="#fde047" stroke="#ca8a04" stroke-width="1"/>
      <path d="M50 15 Q56 22 50 28 Q44 22 50 15 Z" fill="#fb923c"/>
    </svg>
  `),
  gradCap: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <polygon points="50,24 88,42 50,60 12,42" fill="#20231f" stroke="#595c54" stroke-width="2"/>
      <path d="M28 50 L28 68 Q50 78 72 68 L72 50" fill="#2c302a" stroke="#595c54" stroke-width="2"/>
      <line x1="80" y1="46" x2="80" y2="74" stroke="#facc15" stroke-width="3"/>
      <circle cx="80" cy="76" r="4" fill="#facc15"/>
    </svg>
  `),
  rings: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="54" r="18" fill="none" stroke="#eab308" stroke-width="5"/>
      <circle cx="60" cy="54" r="18" fill="none" stroke="#ca8a04" stroke-width="5"/>
      <polygon points="40,24 33,34 40,40 47,34" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>
    </svg>
  `),
  airplane: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 52 L84 22 L66 80 L48 58 L32 68 L36 52 Z" fill="#e0f2fe" stroke="#0369a1" stroke-width="2"/>
      <line x1="84" y1="22" x2="48" y2="58" stroke="#0369a1" stroke-width="2"/>
    </svg>
  `),
  snowflake: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <g stroke="#38bdf8" stroke-width="3" stroke-linecap="round">
        <line x1="50" y1="14" x2="50" y2="86"/>
        <line x1="18" y1="32" x2="82" y2="68"/>
        <line x1="82" y1="32" x2="18" y2="68"/>
      </g>
      <circle cx="50" cy="50" r="6" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
    </svg>
  `),
  noteLove: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <rect x="14" y="28" width="72" height="44" rx="10" fill="#fffef9" stroke="#20231f" stroke-width="2"/>
      <text x="50" y="56" text-anchor="middle" font-family="Georgia, serif" font-size="18" font-style="italic" fill="#20231f">love</text>
    </svg>
  `),
  stampFilm: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="36" fill="none" stroke="#922d24" stroke-width="3" stroke-dasharray="6 4"/>
      <circle cx="50" cy="50" r="28" fill="none" stroke="#922d24" stroke-width="1.5"/>
      <text x="50" y="55" text-anchor="middle" font-family="monospace" font-size="14" font-weight="bold" fill="#922d24">35MM</text>
    </svg>
  `),
  checkCircle: createSVGDataURL(`
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="32" fill="none" stroke="#20231f" stroke-width="3"/>
      <path d="M34 52 L46 64 L68 38" fill="none" stroke="#20231f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `),
};

export const stickers: Sticker[] = [
  // Original 15 preserved in exact order with enriched categories
  { id: "sunglasses", name: "Sunglasses", src: stickerSVGs.sunglasses, category: "cute", tags: ["cool", "summer", "style"] },
  { id: "mustache", name: "Mustache", src: stickerSVGs.mustache, category: "vintage", tags: ["funny", "vintage", "gentleman"] },
  { id: "crown", name: "Crown", src: stickerSVGs.crown, category: "celebration", tags: ["royal", "fancy", "gold"] },
  { id: "heart", name: "Heart", src: stickerSVGs.heart, category: "love", tags: ["love", "cute", "pink"] },
  { id: "star", name: "Star", src: stickerSVGs.star, category: "sparkles", tags: ["bright", "yellow", "sparkle"] },
  { id: "bowtie", name: "Bow Tie", src: stickerSVGs.bowtie, category: "vintage", tags: ["formal", "classy", "red"] },
  { id: "speechBubble", name: "Speech Bubble", src: stickerSVGs.speechBubble, category: "handwritten", tags: ["talk", "text", "comic"] },
  { id: "hat", name: "Hat", src: stickerSVGs.hat, category: "vintage", tags: ["classic", "formal", "black"] },
  { id: "glasses", name: "Glasses", src: stickerSVGs.glasses, category: "minimal", tags: ["smart", "nerdy", "stylish"] },
  { id: "wink", name: "Wink Face", src: stickerSVGs.wink, category: "cute", tags: ["cute", "flirty", "emoji"] },
  { id: "rainbow", name: "Rainbow", src: stickerSVGs.rainbow, category: "nature", tags: ["colorful", "happy", "bright"] },
  { id: "peace", name: "Peace Sign", src: stickerSVGs.peace, category: "minimal", tags: ["peace", "harmony", "hippie"] },
  { id: "lightning", name: "Lightning", src: stickerSVGs.lightning, category: "sparkles", tags: ["electric", "power", "energy"] },
  { id: "diamond", name: "Diamond", src: stickerSVGs.diamond, category: "sparkles", tags: ["precious", "sparkly", "luxury"] },
  { id: "unicorn", name: "Unicorn Horn", src: stickerSVGs.unicorn, category: "cute", tags: ["magical", "colorful", "mythical"] },
  // Expanded Studio Library across remaining categories
  { id: "sparkle-four", name: "Studio Sparkle", src: stickerSVGs.sparkleFour, category: "sparkles", tags: ["sparkle", "twinkle", "korean"] },
  { id: "ribbon-bow", name: "Ribbon Bow", src: stickerSVGs.ribbonBow, category: "cute", tags: ["ribbon", "bow", "coquette", "korean"] },
  { id: "film-camera", name: "Film Camera", src: stickerSVGs.filmCamera, category: "photography", tags: ["camera", "analog", "photo"] },
  { id: "washi-tape", name: "Washi Tape", src: stickerSVGs.washiTape, category: "scrapbook", tags: ["tape", "scrapbook", "journal"] },
  { id: "clover", name: "Lucky Clover", src: stickerSVGs.clover, category: "nature", tags: ["clover", "lucky", "leaf"] },
  { id: "daisy", name: "Daisy", src: stickerSVGs.daisy, category: "nature", tags: ["flower", "spring", "daisy"] },
  { id: "confetti", name: "Confetti", src: stickerSVGs.confetti, category: "celebration", tags: ["party", "confetti", "fun"] },
  { id: "birthday-cake", name: "Birthday Cake", src: stickerSVGs.birthdayCake, category: "birthday", tags: ["birthday", "cake", "party"] },
  { id: "grad-cap", name: "Graduation Cap", src: stickerSVGs.gradCap, category: "graduation", tags: ["graduation", "cap", "school"] },
  { id: "wedding-rings", name: "Wedding Rings", src: stickerSVGs.rings, category: "wedding", tags: ["wedding", "rings", "love"] },
  { id: "paper-plane", name: "Paper Plane", src: stickerSVGs.airplane, category: "travel", tags: ["travel", "plane", "trip"] },
  { id: "snowflake", name: "Snowflake", src: stickerSVGs.snowflake, category: "seasonal", tags: ["winter", "snow", "holiday"] },
  { id: "note-love", name: "Love Stamp", src: stickerSVGs.noteLove, category: "handwritten", tags: ["love", "note", "script"] },
  { id: "stamp-35mm", name: "35mm Stamp", src: stickerSVGs.stampFilm, category: "photography", tags: ["film", "35mm", "analog", "stamp"] },
  { id: "minimal-check", name: "Check Mark", src: stickerSVGs.checkCircle, category: "minimal", tags: ["minimal", "check", "badge"] },
];

export const STICKER_CATEGORIES: Array<{ id: StickerCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "love", label: "Love" },
  { id: "celebration", label: "Celebration" },
  { id: "cute", label: "Cute" },
  { id: "vintage", label: "Vintage" },
  { id: "nature", label: "Nature" },
  { id: "travel", label: "Travel" },
  { id: "seasonal", label: "Seasonal" },
  { id: "wedding", label: "Wedding" },
  { id: "birthday", label: "Birthday" },
  { id: "graduation", label: "Graduation" },
  { id: "minimal", label: "Minimal" },
  { id: "handwritten", label: "Handwritten" },
  { id: "scrapbook", label: "Scrapbook" },
  { id: "photography", label: "Photography" },
  { id: "sparkles", label: "Sparkles" },
];
