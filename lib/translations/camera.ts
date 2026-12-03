import { defineLocaleMessages } from "./locale";

export const cameraCopy = defineLocaleMessages([
  "captureMode", "photo", "strip", "video", "hardware", "available", "zoom",
  "exposure", "focus", "whiteBalance", "defaultMode", "torch", "apply", "applyError",
  "none", "manual", "singleShot", "continuous",
] as const, {
  en: ["Capture mode", "Photo", "Photo strip", "Video", "Camera hardware controls", "Available camera controls", "Zoom", "Exposure compensation", "Focus mode", "White balance", "Camera default", "Torch", "Apply camera settings", "The camera could not apply these settings. Try different values.", "None", "Manual", "Single shot", "Continuous"],
  id: ["Mode pemotretan", "Foto", "Strip foto", "Video", "Kontrol perangkat kamera", "Kontrol kamera yang tersedia", "Zum", "Kompensasi pencahayaan", "Mode fokus", "Keseimbangan putih", "Bawaan kamera", "Lampu", "Terapkan pengaturan kamera", "Kamera gagal menerapkan pengaturan ini. Coba nilai lain.", "Tidak ada", "Manual", "Sekali", "Berkelanjutan"],
  ko: ["촬영 모드", "사진", "사진 띠", "동영상", "카메라 하드웨어 설정", "사용할 수 있는 카메라 설정", "줌", "노출 보정", "초점 모드", "화이트 밸런스", "카메라 기본값", "조명", "카메라 설정 적용", "카메라에 설정을 적용할 수 없습니다. 다른 값을 시도해 보세요.", "없음", "수동", "한 번", "연속"],
  ja: ["撮影モード", "写真", "写真シート", "動画", "カメラ本体の設定", "使用できるカメラ設定", "ズーム", "露出補正", "フォーカスモード", "ホワイトバランス", "カメラの既定値", "ライト", "カメラ設定を適用", "カメラに設定を適用できませんでした。別の値をお試しください。", "なし", "手動", "1回", "連続"],
  zh: ["拍摄模式", "照片", "照片条", "视频", "相机硬件控制", "可用相机控制", "变焦", "曝光补偿", "对焦模式", "白平衡", "相机默认", "照明灯", "应用相机设置", "相机无法应用这些设置。请尝试其他值。", "无", "手动", "单次", "连续"],
  fr: ["Mode de prise de vue", "Photo", "Bande photo", "Vidéo", "Commandes matérielles de l’appareil", "Commandes de caméra disponibles", "Zoom", "Correction d’exposition", "Mode de mise au point", "Balance des blancs", "Réglage par défaut", "Lampe", "Appliquer les réglages", "L’appareil n’a pas pu appliquer ces réglages. Essayez d’autres valeurs.", "Aucun", "Manuel", "Ponctuel", "Continu"],
  de: ["Aufnahmemodus", "Foto", "Fotostreifen", "Video", "Bedienelemente der Kamera", "Verfügbare Kameraeinstellungen", "Zoom", "Belichtungskorrektur", "Fokusmodus", "Weißabgleich", "Kameravorgabe", "Leuchte", "Kameraeinstellungen übernehmen", "Die Kamera konnte diese Einstellungen nicht übernehmen. Versuche andere Werte.", "Keiner", "Manuell", "Einmalig", "Fortlaufend"],
  es: ["Modo de captura", "Foto", "Tira de fotos", "Vídeo", "Controles del dispositivo de cámara", "Controles de cámara disponibles", "Zoom", "Compensación de exposición", "Modo de enfoque", "Balance de blancos", "Valor de la cámara", "Linterna", "Aplicar ajustes de cámara", "La cámara no pudo aplicar estos ajustes. Prueba con otros valores.", "Ninguno", "Manual", "Una vez", "Continuo"],
});
