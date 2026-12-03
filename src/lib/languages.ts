/** Language being taught in an activity (BCP-47 primary tag; matches the DB check). */
export const DEFAULT_LANGUAGE = "en";

export const LANGUAGES = [
  { code: "en", locale: "en-US", label: "English" },
  { code: "es", locale: "es-ES", label: "Español" },
  { code: "fr", locale: "fr-FR", label: "Français" },
  { code: "de", locale: "de-DE", label: "Deutsch" },
  { code: "it", locale: "it-IT", label: "Italiano" },
  { code: "pt", locale: "pt-BR", label: "Português" },
  { code: "nl", locale: "nl-NL", label: "Nederlands" },
  { code: "ru", locale: "ru-RU", label: "Русский" },
  { code: "ja", locale: "ja-JP", label: "日本語" },
  { code: "zh", locale: "zh-CN", label: "中文" },
  { code: "ko", locale: "ko-KR", label: "한국어" },
  { code: "ar", locale: "ar-SA", label: "العربية" },
] as const;

/** Full locale for speech recognition, which needs a region (en → en-US). */
export function speechLocale(code: string = DEFAULT_LANGUAGE) {
  if (code.includes("-")) return code;
  return LANGUAGES.find((language) => language.code === code)?.locale ?? code;
}

export function languageLabel(code?: string) {
  const primary = (code || DEFAULT_LANGUAGE).split("-")[0];
  return LANGUAGES.find((language) => language.code === primary)?.label ?? primary.toUpperCase();
}
