import assert from "node:assert/strict";
import { languageList } from "./languageList.js";

const full = languageList({
  cn: { locale: "cn", id: "ch", name: "Chinese", texts: [] },
  de: { locale: "de", id: "de", name: "German", texts: [] },
});
assert.deepEqual(full, [
  { locale: "cn", code: "ch", name: "Chinese" },
  { locale: "de", code: "de", name: "German" },
]);

const ww2 = languageList({
  cn: { locale: "cn", texts: [{ key: "x", translation: "y" }] },
  en: { locale: "en", texts: [{ key: "x", translation: "x" }] },
  "misc_text.xml": { _variants: [] },
});
assert.deepEqual(ww2, [
  { locale: "cn", code: "cn", name: "Chinese" },
  { locale: "en", code: "en", name: "English" },
]);
assert.deepEqual(languageList(null), []);
console.log("languageList: ok");
