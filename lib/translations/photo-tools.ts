import { defineLocaleMessages } from "./locale";

export const filterNames = defineLocaleMessages([
  "original", "bw", "sepia", "warm", "cool", "soft", "high-contrast", "vintage-film", "disposable", "retro-90s",
  "faded-film", "matte-film", "film-noir", "expired-film", "instant-camera", "grainy-film",
  "cinematic", "pastel", "korean-soft", "natural-portrait", "golden-hour", "moody", "dreamy-glow",
] as const, {
  en: ["Original", "Black & White", "Sepia", "Warm", "Cool", "Soft", "High Contrast", "Vintage Film", "Disposable Cam", "Retro 90s", "Faded Film", "Matte Film", "Film Noir", "Expired Film", "Instant Camera", "Grainy Film", "Cinematic", "Pastel", "Korean Soft", "Natural Portrait", "Golden Hour", "Moody", "Dreamy Glow"],
  id: ["Asli", "Hitam Putih", "Sepia", "Hangat", "Sejuk", "Lembut", "Kontras Tinggi", "Film Klasik", "Kamera Sekali Pakai", "Retro 90-an", "Film Pudar", "Film Matte", "Film Noir", "Film Kedaluwarsa", "Kamera Instan", "Film Berbutir", "Sinematik", "Pastel", "Lembut ala Korea", "Potret Natural", "Cahaya Keemasan", "Remang", "Pendar Lembut"],
  ko: ["원본", "흑백", "세피아", "따뜻하게", "차갑게", "부드럽게", "높은 대비", "빈티지 필름", "일회용 카메라", "90년대 레트로", "빛바랜 필름", "매트 필름", "필름 누아르", "오래된 필름", "즉석 카메라", "입자감 있는 필름", "시네마틱", "파스텔", "한국식 소프트", "자연스러운 인물", "골든 아워", "차분한 분위기", "몽환적인 빛"],
  ja: ["オリジナル", "白黒", "セピア", "暖色", "寒色", "ソフト", "ハイコントラスト", "ビンテージフィルム", "使い切りカメラ", "90年代レトロ", "色あせたフィルム", "マットフィルム", "フィルムノワール", "期限切れフィルム", "インスタントカメラ", "粒子感のあるフィルム", "シネマ風", "パステル", "韓国風ソフト", "自然なポートレート", "夕暮れの光", "ムーディー", "ふんわりした光"],
  zh: ["原图", "黑白", "棕褐色", "暖色", "冷色", "柔和", "高对比度", "复古胶片", "一次性相机", "九十年代复古", "褪色胶片", "哑光胶片", "黑色电影", "过期胶片", "拍立得相机", "颗粒胶片", "电影感", "粉彩", "韩式柔光", "自然人像", "金色时刻", "低调氛围", "梦幻柔光"],
  fr: ["Original", "Noir et blanc", "Sépia", "Chaud", "Froid", "Doux", "Contraste élevé", "Pellicule rétro", "Appareil jetable", "Rétro années 90", "Pellicule délavée", "Pellicule mate", "Film noir", "Pellicule périmée", "Appareil instantané", "Pellicule granuleuse", "Cinéma", "Pastel", "Douceur coréenne", "Portrait naturel", "Heure dorée", "Ambiance sombre", "Lueur diffuse"],
  de: ["Original", "Schwarzweiß", "Sepia", "Warm", "Kühl", "Weich", "Hoher Kontrast", "Vintage-Film", "Einwegkamera", "90er-Retro", "Verblasster Film", "Matter Film", "Film noir", "Abgelaufener Film", "Sofortbildkamera", "Körniger Film", "Kinolook", "Pastell", "Koreanischer Softlook", "Natürliches Porträt", "Goldene Stunde", "Gedämpfte Stimmung", "Sanftes Leuchten"],
  es: ["Original", "Blanco y negro", "Sepia", "Cálido", "Frío", "Suave", "Contraste alto", "Película retro", "Cámara desechable", "Retro de los 90", "Película desvaída", "Película mate", "Cine negro", "Película caducada", "Cámara instantánea", "Película con grano", "Cinematográfico", "Pastel", "Suave coreano", "Retrato natural", "Hora dorada", "Tonos apagados", "Resplandor suave"],
});

export const photoToolsCopy = defineLocaleMessages([
  "target", "previous", "next", "light", "color", "effects", "reset", "exposure", "brightness", "contrast",
  "highlights", "shadows", "gamma", "temperature", "tint", "saturation", "vibrance", "fade", "grain",
  "vignette", "sharpness", "blur", "panHorizontal", "panVertical", "flip", "resetFilters", "zoom",
] as const, {
  en: ["Target photo", "Previous filters", "Next filters", "Light", "Color", "Effects", "Reset {adjustment}", "Exposure", "Brightness", "Contrast", "Highlights", "Shadows", "Gamma", "Temperature", "Tint", "Saturation", "Vibrance", "Film fade", "Film grain", "Vignette", "Sharpness", "Blur", "Pan horizontal", "Pan vertical", "Flip Horizontal", "Reset Filters", "Zoom"],
  id: ["Foto yang diedit", "Filter sebelumnya", "Filter berikutnya", "Cahaya", "Warna", "Efek", "Atur ulang {adjustment}", "Eksposur", "Kecerahan", "Kontras", "Area terang", "Bayangan", "Gamma", "Suhu warna", "Semburat", "Saturasi", "Kecerahan warna", "Pudar film", "Butiran film", "Vinyet", "Ketajaman", "Buram", "Geser horizontal", "Geser vertikal", "Balik horizontal", "Atur ulang filter", "Zum"],
  ko: ["편집할 사진", "이전 필터", "다음 필터", "밝기", "색상", "효과", "{adjustment} 초기화", "노출", "밝기", "대비", "밝은 영역", "어두운 영역", "감마", "색온도", "색조", "채도", "생동감", "필름 페이드", "필름 입자", "비네팅", "선명도", "흐림", "가로 이동", "세로 이동", "좌우 반전", "필터 초기화", "확대"],
  ja: ["対象の写真", "前のフィルター", "次のフィルター", "明暗", "色", "効果", "{adjustment}をリセット", "露出", "明るさ", "コントラスト", "ハイライト", "シャドウ", "ガンマ", "色温度", "色かぶり補正", "彩度", "自然な彩度", "フィルムの色あせ", "フィルム粒子", "周辺減光", "シャープネス", "ぼかし", "横に移動", "縦に移動", "左右反転", "フィルターをリセット", "ズーム"],
  zh: ["选择照片", "上一个滤镜", "下一个滤镜", "光线", "颜色", "效果", "重置{adjustment}", "曝光", "亮度", "对比度", "高光", "阴影", "伽马", "色温", "色调", "饱和度", "自然饱和度", "胶片褪色", "胶片颗粒", "暗角", "锐度", "模糊", "水平平移", "垂直平移", "水平翻转", "重置滤镜", "缩放"],
  fr: ["Photo à régler", "Filtres précédents", "Filtres suivants", "Lumière", "Couleur", "Effets", "Réinitialiser {adjustment}", "Exposition", "Luminosité", "Contraste", "Hautes lumières", "Ombres", "Gamma", "Température", "Teinte", "Saturation", "Vibrance", "Décoloration", "Grain de pellicule", "Vignettage", "Netteté", "Flou", "Déplacement horizontal", "Déplacement vertical", "Retourner horizontalement", "Réinitialiser les filtres", "Zoom"],
  de: ["Foto zum Anpassen", "Vorherige Filter", "Nächste Filter", "Licht", "Farbe", "Effekte", "{adjustment} zurücksetzen", "Belichtung", "Helligkeit", "Kontrast", "Lichter", "Tiefen", "Gamma", "Farbtemperatur", "Farbton", "Sättigung", "Dynamik", "Verblassen", "Filmkörnung", "Vignette", "Schärfe", "Weichzeichnung", "Horizontal verschieben", "Vertikal verschieben", "Horizontal spiegeln", "Filter zurücksetzen", "Zoom"],
  es: ["Foto para ajustar", "Filtros anteriores", "Filtros siguientes", "Luz", "Color", "Efectos", "Restablecer {adjustment}", "Exposición", "Brillo", "Contraste", "Iluminaciones", "Sombras", "Gamma", "Temperatura", "Matiz", "Saturación", "Intensidad de color", "Desvanecimiento", "Grano de película", "Viñeta", "Nitidez", "Desenfoque", "Desplazar horizontalmente", "Desplazar verticalmente", "Voltear horizontalmente", "Restablecer filtros", "Zoom"],
});
