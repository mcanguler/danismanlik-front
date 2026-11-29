import { createCn } from "cn/config";

// globals.css içindeki özel yazı boyutu token'ları (--text-*). cn bunları
// tanımazsa "text-body-md" gibi class'ları renk sanıp "text-on-surface" gibi
// renk class'larını siliyor ve "text-sm" ile çakışmayı çözemiyor.
// globals.css'e yeni bir --text-* token'ı eklenirse buraya da eklenmeli.
const CUSTOM_TEXT_SIZES = [
  "display",
  "display-mobile",
  "headline-lg",
  "headline-lg-mobile",
  "headline-md",
  "headline-sm",
  "title-lg",
  "title-md",
  "body-lg",
  "body-md",
  "body-sm",
  "label-lg",
  "label-md",
  "label-sm",
];

export const cn = createCn({
  extend: {
    theme: { text: CUSTOM_TEXT_SIZES },
  },
});
