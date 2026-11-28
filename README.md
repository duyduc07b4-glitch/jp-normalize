# jp-normalize

**Normalize Japanese text in data files — so the same name, address or product actually matches itself.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)

Every Japanese dataset has this bug hiding in it. The same customer appears as `タナカタロウ`, `ﾀﾅｶﾀﾛｳ` and `ＴＡＮＡＫＡ　ＴＡＲＯ`; the same address is keyed once with fullwidth digits and once with halfwidth. Exact-match joins, dedup jobs and search indexes treat them as different people — the notorious 全角/半角ゆらぎ (width fluctuation) problem.

`jp-normalize` runs one deterministic pipeline over your text files so variants collapse to a single canonical form **before** they reach your database:

| Variant | Normalized |
|---|---|
| `ｶﾞﾝﾊﾞﾙ` (halfwidth kana + separate dakuten marks) | `ガンバル` |
| `ＴＡＲＯ　１２３` (fullwidth ASCII, ideographic space) | `TARO 123` |
| `3〜5日` (U+301C wave dash, with `--wave-dash`) | `3～5日` |

## Quick start

```sh
# clean a file into a new file
npx jp-normalize customers.csv > customers.clean.csv

# gate an import in CI: fail if any file is not normalized yet
npx jp-normalize --check master/*.csv

# rewrite in place, full Unicode NFKC
npx jp-normalize --write --nfkc export.txt

# stdin works too
echo 'ﾀﾅｶ　１２３' | npx jp-normalize
# => タナカ 123
```

## Two pipelines

**Safe (default)** — meaning-preserving width unification only:

- halfwidth katakana → fullwidth, composing dakuten/handakuten sequences (`ｶﾞ` → `ガ`, `ﾊﾟ` → `パ`, `ｳﾞ` → `ヴ`)
- halfwidth kana punctuation (`､｡ｰ･｢｣`) → fullwidth
- fullwidth ASCII variants (`Ａ-ｚ`, `０-９`, fullwidth symbols) → ASCII
- ideographic space U+3000 → ASCII space

**NFKC (`--nfkc`)** — full Unicode compatibility normalization. Everything above, *plus* folds such as `①` → `1`, `㌀` → `アパート`, `㈱` → `(株)`. More aggressive: use it when the receiving system expects NFKC, not as a default.

## Options

| Flag | Description |
|---|---|
| `--nfkc` | Use full Unicode NFKC instead of the safe pipeline |
| `--no-kana` | Keep halfwidth katakana as-is (safe pipeline) |
| `--no-ascii` | Keep fullwidth ASCII variants as-is (safe pipeline) |
| `--keep-space` | Keep U+3000 ideographic spaces as-is (safe pipeline) |
| `--wave-dash` | Convert U+301C `〜` (wave dash) to U+FF5E `～` — the form Shift_JIS systems store. Applies in both pipelines (NFKC alone leaves U+301C unchanged) |
| `--check` | Write nothing; list files that would change, exit 1 if any would |
| `--write` | Rewrite files in place (requires file arguments) |

Exit codes: `0` ok · `1` `--check` found lines that would change · `2` usage or I/O error.

The pipeline is idempotent: normalizing already-normalized text changes nothing, so it is safe to run on every import.

## Library use

```js
import { normalizeText } from 'jp-normalize/src/normalize.js';

normalizeText('ﾀﾅｶ　ＴＡＲＯ１２３');                 // 'タナカ TARO123'
normalizeText('①', {});                               // '①' (safe mode keeps it)
normalizeText('①', { nfkc: true });                   // '1'
normalizeText('3〜5日', { waveDash: true });          // '3～5日'
```

## How is this different from a code linter?

This tool is for **data text** — CSV exports, master files, address lists — where the *content itself* should be rewritten to a canonical form. It is the companion of [zenkaku-guard](https://github.com/duyduc07b4-glitch/zenkaku-guard), which does the opposite job in *source code*: report fullwidth characters in code positions without ever touching legitimate Japanese string content.

## Known limitations

- Input is read as UTF-8. For Shift_JIS data, convert first (e.g. with `jp-csv`) — normalization operates on characters, not encodings.
- Normalization is not transliteration: kanji variants （旧字体/新字体， e.g. `髙` vs `高`) and kana↔romaji differences are out of scope.
- Long-vowel and iteration marks (`ー`, `々`) are preserved as-is; unifying them is a business rule, not a width rule.

## Roadmap

- v0.2 — CSV-aware mode: normalize selected columns only
- v0.3 — address-oriented rules (丁目/番地 digit unification) as an opt-in preset

## Contributing

Issues and pull requests are welcome. Please run `npm test` before submitting.

## License

[MIT](LICENSE)
