import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeText, kanaToFullwidth, fullwidthAsciiToHalf, countChangedLines } from '../src/normalize.js';

test('kana: halfwidth katakana becomes fullwidth', () => {
  assert.equal(kanaToFullwidth('ﾀﾅｶﾀﾛｳ'), 'タナカタロウ');
  assert.equal(kanaToFullwidth('ｱｲｳｴｵ'), 'アイウエオ');
  assert.equal(kanaToFullwidth('ｧｨｩｪｫｬｭｮｯ'), 'ァィゥェォャュョッ');
});

test('kana: dakuten and handakuten sequences compose', () => {
  assert.equal(kanaToFullwidth('ｶﾞﾝﾊﾞﾙ'), 'ガンバル');
  assert.equal(kanaToFullwidth('ﾊﾟﾋﾟﾌﾟ'), 'パピプ');
  assert.equal(kanaToFullwidth('ｳﾞｧｲｵﾘﾝ'), 'ヴァイオリン');
  assert.equal(kanaToFullwidth('ｽﾞｯﾄ'), 'ズット');
});

test('kana: halfwidth punctuation converts, kanji and fullwidth kana untouched', () => {
  assert.equal(kanaToFullwidth('｢ﾃｽﾄ｣､｡ｰ･'), '「テスト」、。ー・');
  assert.equal(kanaToFullwidth('田中タロウ'), '田中タロウ');
});

test('ascii: fullwidth ASCII variants become halfwidth', () => {
  assert.equal(fullwidthAsciiToHalf('ＡＢＣａｂｃ１２３！＠'), 'ABCabc123!@');
  assert.equal(fullwidthAsciiToHalf('日本語'), '日本語');
});

test('safe pipeline: combined normalization', () => {
  assert.equal(normalizeText('ﾀﾅｶ　ﾀﾛｳ（ＴＡＲＯ）１２３'), 'タナカ タロウ(TARO)123');
});

test('safe pipeline: respects the opt-out flags', () => {
  assert.equal(normalizeText('ｱＢ', { kana: false }), 'ｱB');
  assert.equal(normalizeText('ｱＢ', { ascii: false }), 'アＢ');
  assert.equal(normalizeText('ｱ　Ｂ', { space: false }), 'ア　B');
});

test('wave dash: off by default, converts U+301C to U+FF5E when enabled', () => {
  assert.equal(normalizeText('3〜5日'), '3〜5日');
  assert.equal(normalizeText('3〜5日', { waveDash: true }), '3～5日');
});

test('nfkc mode: folds compatibility characters the safe pipeline keeps', () => {
  assert.equal(normalizeText('①', {}), '①'); // safe mode leaves it alone
  assert.equal(normalizeText('①', { nfkc: true }), '1');
  assert.equal(normalizeText('ｶﾞﾝﾊﾞﾙ　Ａ', { nfkc: true }), 'ガンバル A');
  // NFKC does not touch the wave dash; the explicit option still applies
  assert.equal(normalizeText('〜', { nfkc: true }), '〜');
  assert.equal(normalizeText('〜', { nfkc: true, waveDash: true }), '～');
});

test('idempotent: normalizing twice changes nothing the second time', () => {
  const input = 'ﾀﾅｶ　ＴＡＲＯ１２３ｶﾞ';
  const once = normalizeText(input);
  assert.equal(normalizeText(once), once);
  const onceNfkc = normalizeText(input, { nfkc: true });
  assert.equal(normalizeText(onceNfkc, { nfkc: true }), onceNfkc);
});

test('countChangedLines counts differing lines', () => {
  assert.equal(countChangedLines('a\nb\nc', 'a\nB\nc'), 1);
  assert.equal(countChangedLines('a\nb', 'a\nb'), 0);
  assert.equal(countChangedLines('ｱ\nｲ', 'ア\nイ'), 2);
});
