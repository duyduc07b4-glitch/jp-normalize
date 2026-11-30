---
name: jp-normalize
description: Normalize Japanese text in data files so the same name, address or product actually matches itself — converts halfwidth katakana to fullwidth with dakuten composition, fullwidth ASCII variants to ASCII, and ideographic spaces to plain spaces, with an optional full Unicode NFKC pipeline. Use before importing, joining, deduplicating or indexing Japanese datasets, and as a CI gate that fails when a file is not normalized yet. Never use it to convert encodings (input must already be UTF-8), to unify kanji variants, or on source code, where the companion tool zenkaku-guard is the right choice.
---

# jp-normalize

`jp-normalize` normalizes **Japanese text in data
files** — so the same name, address or product
actually matches itself. Every Japanese dataset has
the same bug hiding in it: one customer appears as
`タナカタロウ`, `ﾀﾅｶﾀﾛｳ` and `ＴＡＮＡＫＡ　ＴＡＲＯ`, and
exact-match joins, dedup jobs and search indexes
treat them as different people — the 全角/半角ゆらぎ
(width fluctuation) problem. This tool runs one
deterministic pipeline over text files so variants
collapse to a single canonical form before they
reach a database.

Requires Node.js ≥ 18. Zero dependencies, fully
offline. Not on npm — run it in place from a clone
of the repository (the `npx jp-normalize` form in
the README only works once the package is
published; from a clone use the `node src/cli.js`
form below).

| Variant | Normalized |
| --- | --- |
| `ｶﾞﾝﾊﾞﾙ` (halfwidth kana + separate dakuten marks) | `ガンバル` |
| `ＴＡＲＯ　１２３` (fullwidth ASCII, ideographic space) | `TARO 123` |
| `3〜5日` (U+301C wave dash, with `--wave-dash`) | `3～5日` |

## When to use

- Cleaning CSV exports, master files and address
  lists before an import, join or dedup run.
- Gating an import in CI with `--check` — it writes
  nothing, lists the files that would change, and
  exits 1 if any would.
- Rewriting files in place with `--write` once the
  pipeline choice (safe vs `--nfkc`) is settled.
- One-off cleanup through stdin/stdout in a pipe.

## When NOT to use

- Encoding conversion — input is read as UTF-8.
  Shift_JIS data must be converted first (the
  companion tool jp-csv does that); normalization
  operates on characters, not encodings.
- Kanji variant unification （旧字体/新字体， `髙` vs
  `高`) or kana↔romaji transliteration — out of
  scope by design.
- Source code — use zenkaku-guard there; it reports
  fullwidth characters in code positions without
  touching legitimate Japanese string content.

## Commands

Run from the repository clone:

```bash
node src/cli.js customers.csv > customers.clean.csv   # clean a file to stdout
node src/cli.js --check master.csv                    # CI gate; exit 1 if it would change
node src/cli.js --write --nfkc export.txt             # rewrite in place, full NFKC
echo 'ﾀﾅｶ　１２３' | node src/cli.js                    # stdin works too → タナカ 123
node src/cli.js --help
node src/cli.js --version                             # prints 0.1.0
```

## Two pipelines

**Safe (default)** — meaning-preserving width
unification only:

- halfwidth katakana → fullwidth, composing
  dakuten/handakuten sequences (`ｶﾞ` → `ガ`,
  `ﾊﾟ` → `パ`, `ｳﾞ` → `ヴ`)
- halfwidth kana punctuation (`､｡ｰ･｢｣`) → fullwidth
- fullwidth ASCII variants (`Ａ-ｚ`, `０-９`,
  fullwidth symbols) → ASCII
- ideographic space U+3000 → ASCII space

**NFKC (`--nfkc`)** — full Unicode compatibility
normalization: everything above, *plus* folds such
as `①` → `1`, `㌀` → `アパート`, `㈱` → `(株)`. More
aggressive — use it when the receiving system
expects NFKC, not as a default.

| Flag | Description |
| --- | --- |
| `--nfkc` | Full Unicode NFKC instead of the safe pipeline |
| `--no-kana` | Keep halfwidth katakana as-is (safe pipeline) |
| `--no-ascii` | Keep fullwidth ASCII variants as-is (safe pipeline) |
| `--keep-space` | Keep U+3000 ideographic spaces as-is (safe pipeline) |
| `--wave-dash` | Convert U+301C `〜` to U+FF5E `～` — the form Shift_JIS systems store. Applies in both pipelines (NFKC alone leaves U+301C unchanged) |
| `--check` | Write nothing; list files that would change, exit 1 if any would |
| `--write` | Rewrite files in place (requires file arguments) |

Exit codes, verified below: `0` ok (with `--check`,
nothing to change); `1` `--check` found lines that
would change; `2` usage or I/O error.

The pipeline is idempotent — normalizing
already-normalized text changes nothing, so it is
safe to run on every import.

## Verified behavior (smoke-tested 30/11/2026, fictional data)

All data below is invented test data.

- `echo 'ﾀﾅｶ　１２３' | node src/cli.js` printed
  `タナカ 123` and exited 0 — halfwidth kana composed,
  ideographic space folded, fullwidth digits halved.
- `ｶﾞﾝﾊﾞﾙ` normalized to `ガンバル` — the separate
  dakuten mark was composed into the kana.
- Safe mode left `①` untouched; `--nfkc` folded it
  to `1`. `3〜5日` stayed unchanged until
  `--wave-dash` was added, which produced `3～5日`.
- `--check` on a fictional customers file containing
  halfwidth kana listed the file and exited 1;
  after `--write`, the file on disk was normalized
  and a second `--check` exited 0.
- A nonexistent input file exited 2 with a one-line
  error.
- Library calls verified: `normalizeText('ﾀﾅｶ
  ＴＡＲＯ１２３')` returned `'タナカ TARO123'`,
  `normalizeText('①', {})` returned `'①'`,
  `normalizeText('①', { nfkc: true })` returned
  `'1'`, and `normalizeText('3〜5日', { waveDash:
  true })` returned `'3～5日'`.

## Library use

```js
import { normalizeText } from './src/normalize.js';

normalizeText('ﾀﾅｶ　ＴＡＲＯ１２３');                 // 'タナカ TARO123'
normalizeText('①', {});                               // '①' (safe mode keeps it)
normalizeText('①', { nfkc: true });                   // '1'
normalizeText('3〜5日', { waveDash: true });          // '3～5日'
```

The single-step helpers `kanaToFullwidth` and
`fullwidthAsciiToHalf`, and `countChangedLines`, are
exported from the same module.

## Limitations

Honest list (from the README, confirmed in testing):

- Input is read as UTF-8 — for Shift_JIS data,
  convert first (for example with jp-csv).
- Normalization is not transliteration — kanji
  variants and kana↔romaji differences are out of
  scope.
- Long-vowel and iteration marks (`ー`, `々`) are
  preserved as-is; unifying them is a business rule,
  not a width rule.
