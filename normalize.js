// Japanese text normalization for data files: unify the width and shape
// variants that make the "same" name or address fail to match in
// databases, dedup jobs and search indexes.
//
// Two modes:
//  - safe (default): a conservative, meaning-preserving pipeline —
//    halfwidth katakana -> fullwidth (with dakuten composition),
//    fullwidth ASCII variants -> ASCII, ideographic space -> space.
//  - nfkc: full Unicode NFKC (String.prototype.normalize), which also
//    folds compatibility characters such as ① -> 1 and ㌀ -> アパート.
//    More aggressive; opt-in.

// Halfwidth -> fullwidth katakana, as parallel strings.
const HALF_KANA = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜｦﾝｧｨｩｪｫｬｭｮｯ';
const FULL_KANA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンァィゥェォャュョッ';

const KANA_MAP = new Map();
for (let i = 0; i < HALF_KANA.length; i++) KANA_MAP.set(HALF_KANA[i], FULL_KANA[i]);
// Halfwidth punctuation and symbols.
KANA_MAP.set('､', '、');
KANA_MAP.set('｡', '。');
KANA_MAP.set('ｰ', 'ー');
KANA_MAP.set('｢', '「');
KANA_MAP.set('｣', '」');
KANA_MAP.set('･', '・');

// Voiced (dakuten) combinations: base fullwidth kana -> voiced form.
const DAKUTEN = new Map(Object.entries({
  カ: 'ガ', キ: 'ギ', ク: 'グ', ケ: 'ゲ', コ: 'ゴ',
  サ: 'ザ', シ: 'ジ', ス: 'ズ', セ: 'ゼ', ソ: 'ゾ',
  タ: 'ダ', チ: 'ヂ', ツ: 'ヅ', テ: 'デ', ト: 'ド',
  ハ: 'バ', ヒ: 'ビ', フ: 'ブ', ヘ: 'ベ', ホ: 'ボ',
  ウ: 'ヴ', ワ: 'ヷ', ヰ: 'ヸ', ヱ: 'ヹ', ヲ: 'ヺ',
}));
// Semi-voiced (handakuten) combinations.
const HANDAKUTEN = new Map(Object.entries({
  ハ: 'パ', ヒ: 'ピ', フ: 'プ', ヘ: 'ペ', ホ: 'ポ',
}));

const DAKUTEN_MARK = 'ﾞ'; // U+FF9E halfwidth voiced sound mark
const HANDAKUTEN_MARK = 'ﾟ'; // U+FF9F halfwidth semi-voiced sound mark

/** Convert halfwidth katakana (incl. dakuten sequences) to fullwidth. */
export function kanaToFullwidth(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const full = KANA_MAP.get(ch);
    if (full !== undefined) {
      const next = text[i + 1];
      if (next === DAKUTEN_MARK && DAKUTEN.has(full)) {
        out += DAKUTEN.get(full);
        i++;
      } else if (next === HANDAKUTEN_MARK && HANDAKUTEN.has(full)) {
        out += HANDAKUTEN.get(full);
        i++;
      } else {
        out += full;
      }
    } else if (ch === DAKUTEN_MARK) {
      out += '゛'; // U+309B, a standalone dakuten
    } else if (ch === HANDAKUTEN_MARK) {
      out += '゜'; // U+309C
    } else {
      out += ch;
    }
  }
  return out;
}

/** Convert fullwidth ASCII variants (U+FF01..U+FF5E) to ASCII. */
export function fullwidthAsciiToHalf(text) {
  return text.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
}

/**
 * Normalize Japanese text.
 * Options: { nfkc=false, kana=true, ascii=true, space=true, waveDash=false }
 *  - space:    U+3000 ideographic space -> ASCII space
 *  - waveDash: U+301C WAVE DASH 〜 -> U+FF5E FULLWIDTH TILDE ～ (the form
 *              Shift_JIS systems and most Japanese databases actually store)
 * In nfkc mode the kana/ascii/space flags are ignored (NFKC covers them,
 * and more); waveDash still applies because NFKC leaves U+301C unchanged.
 */
export function normalizeText(text, options = {}) {
  const { nfkc = false, kana = true, ascii = true, space = true, waveDash = false } = options;
  let out;
  if (nfkc) {
    out = text.normalize('NFKC');
  } else {
    out = text;
    if (kana) out = kanaToFullwidth(out);
    if (ascii) out = fullwidthAsciiToHalf(out);
    if (space) out = out.replaceAll('　', ' ');
  }
  if (waveDash) out = out.replaceAll('〜', '～');
  return out;
}

/** Count the lines that normalization would change (for --check / reporting). */
export function countChangedLines(before, after) {
  const a = before.split('\n');
  const b = after.split('\n');
  let count = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i]) count++;
  }
  return count;
}
