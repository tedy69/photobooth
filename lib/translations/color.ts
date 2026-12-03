const fields = [
  "hue", "area", "opacity", "swatches", "recent", "reset", "copy", "copied",
  "eyedropper", "transparent", "apply", "invalid", "text", "textBackground", "ink", "frame",
] as const;
type LabelValues<T extends readonly string[]> = { -readonly [Index in keyof T]: string };
type Fields = LabelValues<typeof fields>;
type ColorCopy = Record<(typeof fields)[number], string>;

function labels(...values: Fields): ColorCopy {
  return Object.fromEntries(fields.map((field, index) => [field, values[index]])) as ColorCopy;
}

const en = labels("Hue", "Saturation and brightness", "Opacity", "Swatches", "Recent", "Reset", "Copy HEX", "HEX copied.", "Pick from screen", "Transparent", "Apply color", "Enter a valid HEX, RGB, or HSL color.", "Text color", "Text background", "Ink color", "Frame color");
const copy: Record<string, ColorCopy> = {
  en,
  id: labels("Rona", "Saturasi dan kecerahan", "Opasitas", "Palet", "Terakhir dipakai", "Atur ulang", "Salin HEX", "HEX disalin.", "Pilih dari layar", "Transparan", "Terapkan warna", "Masukkan warna HEX, RGB, atau HSL yang valid.", "Warna teks", "Latar teks", "Warna tinta", "Warna bingkai"),
  ko: labels("색조", "채도 및 밝기", "불투명도", "색상 견본", "최근 색상", "초기화", "HEX 복사", "HEX를 복사했습니다.", "화면에서 색 선택", "투명", "색상 적용", "올바른 HEX, RGB 또는 HSL 색상을 입력하세요.", "텍스트 색상", "텍스트 배경", "잉크 색상", "테두리 색상"),
  ja: labels("色相", "彩度と明るさ", "不透明度", "色見本", "最近の色", "リセット", "HEX をコピー", "HEX をコピーしました。", "画面から選択", "透明", "色を適用", "有効な HEX、RGB または HSL の色を入力してください。", "文字色", "文字の背景", "インクの色", "枠の色"),
  zh: labels("色相", "饱和度和亮度", "不透明度", "色板", "最近使用", "重置", "复制 HEX", "已复制 HEX。", "从屏幕取色", "透明", "应用颜色", "请输入有效的 HEX、RGB 或 HSL 颜色。", "文字颜色", "文字背景", "画笔颜色", "边框颜色"),
  fr: labels("Teinte", "Saturation et luminosité", "Opacité", "Palette", "Couleurs récentes", "Réinitialiser", "Copier le HEX", "Code HEX copié.", "Prélever à l’écran", "Transparent", "Appliquer la couleur", "Saisissez une couleur HEX, RGB ou HSL valide.", "Couleur du texte", "Fond du texte", "Couleur de l’encre", "Couleur du cadre"),
  de: labels("Farbton", "Sättigung und Helligkeit", "Deckkraft", "Farbfelder", "Letzte Farben", "Zurücksetzen", "HEX kopieren", "HEX kopiert.", "Vom Bildschirm wählen", "Transparent", "Farbe anwenden", "Gib eine gültige HEX-, RGB- oder HSL-Farbe ein.", "Textfarbe", "Texthintergrund", "Tintenfarbe", "Rahmenfarbe"),
  es: labels("Tono", "Saturación y brillo", "Opacidad", "Muestras", "Colores recientes", "Restablecer", "Copiar HEX", "HEX copiado.", "Elegir de la pantalla", "Transparente", "Aplicar color", "Introduce un color HEX, RGB o HSL válido.", "Color del texto", "Fondo del texto", "Color de la tinta", "Color del marco"),
};

export const getColorCopy = (language: string) => copy[language] ?? en;
