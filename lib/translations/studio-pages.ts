import { studioPages } from "../studio-pages";
import { defineLocaleMessages, type StudioLocale } from "./locale";

export type StudioPageSlug = keyof typeof studioPages;
const [korean, instant, collage] = Object.values(studioPages);
const pageCopy = defineLocaleMessages([
  "guide", "other", "all", "koreanTitle", "koreanIntro", "koreanGuide",
  "instantTitle", "instantIntro", "instantGuide", "collageTitle", "collageIntro", "collageGuide",
] as const, {
  en: ["Using this layout", "Other photo layouts", "All layouts",
    korean.title, korean.intro, korean.instructions,
    instant.title, instant.intro, instant.instructions,
    collage.title, collage.intro, collage.instructions],
  id: ["Cara menggunakan tata letak ini", "Tata letak foto lain", "Semua tata letak",
    "Photobooth empat foto ala Korea", "Ambil empat potret, susun sebagai strip ala Korea, lalu tambahkan keterangan.", "Gunakan hitung mundur untuk berganti pose. Foto ulang satu bingkai sebelum mengedit, lalu unduh gambar atau buat PDF 2 × 6 inci dari opsi cetak.",
    "Pembuat bingkai foto instan", "Ubah foto dari kamera atau ponsel menjadi potret bergaya cetak instan.", "Impor satu foto atau ambil foto baru. Di editor, sesuaikan potongan dan tambahkan keterangan singkat sebelum mengunduh gambar.",
    "Pembuat kolase sembilan foto", "Susun hingga sembilan foto dalam kisi persegi yang bisa diedit dan diunduh.", "Impor beberapa foto untuk mengisi kisi. Gunakan tombol panah di bawah foto untuk mengubah urutan, atau pilih kisi yang lebih kecil jika fotonya lebih sedikit."],
  ko: ["이 레이아웃 사용 방법", "다른 사진 레이아웃", "모든 레이아웃",
    "한국식 네 컷 포토부스", "인물 사진 네 장을 찍어 한국식 사진 띠로 배치하고 문구를 추가하세요.", "카운트다운으로 포즈를 바꿀 시간을 확보하세요. 편집 전에 한 컷씩 다시 찍을 수 있습니다. 이미지로 저장하거나 인쇄 옵션에서 2 × 6인치 PDF를 만드세요.",
    "즉석 사진 프레임 만들기", "카메라나 휴대전화의 사진을 즉석 인화 느낌의 인물 사진으로 바꿔 보세요.", "사진 한 장을 가져오거나 새로 찍으세요. 편집기에서 구도를 조정하고 아래에 짧은 문구를 추가한 뒤 다운로드하세요.",
    "아홉 장 사진 콜라주 만들기", "최대 아홉 장의 사진을 정사각형 격자에 배치해 편집하고 다운로드하세요.", "사진을 한꺼번에 가져와 격자를 채우세요. 사진 아래의 화살표로 순서를 바꾸거나, 사진이 적으면 더 작은 격자를 선택하세요."],
  ja: ["このレイアウトの使い方", "ほかの写真レイアウト", "すべてのレイアウト",
    "韓国式4カットフォトブース", "ポートレートを4枚撮り、韓国風の写真シートに並べてメッセージを入れましょう。", "カウントダウンの間にポーズを変えられます。編集前に1枚ずつ撮り直せます。画像で保存するか、印刷設定から2 × 6インチのPDFを作成してください。",
    "インスタント写真風フレーム", "カメラやスマートフォンの写真をインスタントプリント風のポートレートに仕上げましょう。", "写真を1枚読み込むか、新しく撮影してください。エディターで切り抜きを調整し、下部に短いキャプションを入れてからダウンロードできます。",
    "9枚写真コラージュ作成", "最大9枚の写真を正方形に並べて編集し、ダウンロードできます。", "複数の写真をまとめて読み込んで、枠を埋めてください。写真の下の矢印で順序を変えられます。枚数が少ない場合は、小さいレイアウトを選んでください。"],
  zh: ["如何使用此版式", "其他照片版式", "全部版式",
    "韩式四格照片亭", "拍摄四张人像，排成韩式照片条，并添加自己的文字。", "使用倒计时留出换姿势的时间。编辑前可以单独重拍任意一格，然后保存图片，或在打印选项中生成 2 × 6 英寸 PDF。",
    "即时成像相框制作", "把相机或手机照片变成即时冲印风格的人像。", "导入或新拍一张照片。在编辑器中调整裁剪，添加简短的底部文字，然后下载图片。",
    "九宫格拼图制作", "将最多九张照片排成可编辑、可下载的正方形拼图。", "一次导入多张照片填满网格。用照片下方的箭头调整顺序，照片较少时可选择较小的网格。"],
  fr: ["Utiliser cette disposition", "Autres dispositions photo", "Toutes les dispositions",
    "Photomaton coréen à quatre poses", "Prenez quatre portraits, disposez-les sur une bande de style coréen et ajoutez votre légende.", "Le retardateur laisse le temps de changer de pose. Reprenez une photo avant les retouches, puis enregistrez l’image ou créez un PDF de 2 × 6 po dans les options d’impression.",
    "Cadre photo instantanée", "Transformez une photo de votre appareil ou de votre téléphone en portrait au style instantané.", "Importez une photo ou prenez-en une nouvelle. Dans l’éditeur, ajustez le cadrage et ajoutez une brève légende au bas de l’image avant le téléchargement.",
    "Collage de neuf photos", "Disposez jusqu’à neuf photos dans une grille carrée à retoucher et télécharger.", "Importez les photos ensemble pour remplir la grille. Utilisez les flèches sous les photos pour modifier leur ordre. Choisissez une grille plus petite si vous avez moins de photos."],
  de: ["Dieses Layout verwenden", "Weitere Fotolayouts", "Alle Layouts",
    "Koreanische Fotokabine mit vier Bildern", "Nimm vier Porträts auf, ordne sie auf einem koreanischen Fotostreifen an und füge einen eigenen Text hinzu.", "Mit dem Countdown hast du Zeit für einen Posenwechsel. Du kannst ein einzelnes Bild erneut aufnehmen. Speichere den Streifen als Bild oder erstelle über die Druckoptionen ein PDF im Format 2 × 6 Zoll.",
    "Sofortbild-Rahmen erstellen", "Mach aus einem Kamera- oder Handyfoto ein Porträt im Sofortbild-Stil.", "Importiere ein Foto oder nimm ein neues auf. Passe den Ausschnitt an und füge unten einen kurzen Text hinzu, bevor du das Bild herunterlädst.",
    "Collage aus neun Fotos erstellen", "Ordne bis zu neun Fotos in einem quadratischen Raster an, das du bearbeiten und herunterladen kannst.", "Importiere die Fotos zusammen, um das Raster zu füllen. Ändere die Reihenfolge mit den Pfeilen unter den Fotos. Wähle ein kleineres Raster, wenn du weniger Fotos hast."],
  es: ["Cómo usar este diseño", "Otros diseños de fotos", "Todos los diseños",
    "Fotomatón coreano de cuatro fotos", "Toma cuatro retratos, ordénalos en una tira de estilo coreano y añade tu propio texto.", "Usa la cuenta atrás para cambiar de pose. Puedes repetir una foto antes de editar. Guarda la tira como imagen o crea un PDF de 2 × 6 pulgadas desde las opciones de impresión.",
    "Marcos para fotos instantáneas", "Convierte una foto de tu cámara o teléfono en un retrato con estilo de foto instantánea.", "Importa una foto o toma una nueva. Ajusta el recorte y añade un texto breve en la parte inferior antes de descargar la imagen.",
    "Collage de nueve fotos", "Coloca hasta nueve fotos en una cuadrícula que puedes editar y descargar.", "Importa las fotos juntas para llenar la cuadrícula. Usa las flechas bajo las fotos para reordenarlas. Elige una cuadrícula más pequeña si tienes menos fotos."],
});

const content = {
  "korean-photobooth": ["koreanTitle", "koreanIntro", "koreanGuide"],
  "polaroid-maker": ["instantTitle", "instantIntro", "instantGuide"],
  "photo-collage-maker": ["collageTitle", "collageIntro", "collageGuide"],
} as const satisfies Record<StudioPageSlug, readonly (keyof typeof pageCopy.en)[]>;

export function getStudioPageCopy(language: StudioLocale, slug: StudioPageSlug) {
  const copy = pageCopy[language];
  const [title, intro, guide] = content[slug];
  return { title: copy[title], intro: copy[intro], instructions: copy[guide],
    guide: copy.guide, other: copy.other, all: copy.all };
}
