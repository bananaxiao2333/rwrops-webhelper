const LANGUAGE_NAME_FALLBACK = {
  cn: "Chinese",
  de: "German",
  en: "English",
  es: "Spanish",
  fr: "French",
  it: "Italian",
  kr: "Korean",
  pl: "Polish",
  pt: "Portuguese",
  ru: "Russian",
};

/* Packages that do not layer vanilla only ship translation XML files; they have
 * texts but no language.xml metadata (id/name). Keep those locales selectable,
 * while dropping nameless internal translation fragments. */
export function languageList(languageData) {
  if (!languageData) return [];
  return Object.entries(languageData)
    .filter(([key, value]) =>
      !key.startsWith("_") &&
      (value?.name || value?.locale || (Array.isArray(value?.texts) && value.texts.length > 0)))
    .map(([key, value]) => {
      const locale = value.locale || value.key || key;
      return {
        locale: key,
        code: value.id || locale,
        name: value.name || LANGUAGE_NAME_FALLBACK[locale] || locale,
      };
    });
}
