#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { normalizeText, countChangedLines } from './normalize.js';

const VERSION = '0.1.0';

const HELP = `jp-normalize ${VERSION} — normalize Japanese text in data files so the
same name, address or product actually matches itself.

Default ("safe") pipeline:
  halfwidth katakana  ｶﾞﾝﾊﾞﾙ   ->  ガンバル   (dakuten composed)
  fullwidth ASCII     ＡＢＣ１２  ->  ABC12
  ideographic space   U+3000    ->  ASCII space

Usage:
  jp-normalize [options] [file ...]     (no files: read stdin, write stdout)

Options:
  --nfkc          Full Unicode NFKC instead of the safe pipeline
                  (also folds ① -> 1, ㌀ -> アパート, etc.)
  --no-kana       Keep halfwidth katakana as-is
  --no-ascii      Keep fullwidth ASCII variants as-is
  --keep-space    Keep U+3000 ideographic spaces as-is
  --wave-dash     Convert U+301C 〜 (wave dash) to U+FF5E ～
  --check         Write nothing; list files that would change and
                  exit 1 if any would (CI / pre-import gate)
  --write         Rewrite files in place (requires file arguments)
  -h, --help      Show this help
  -v, --version   Show version

Exit codes: 0 = ok (with --check: nothing to change),
            1 = --check found lines that would change,
            2 = usage or I/O error.

Examples:
  jp-normalize customers.csv > customers.clean.csv
  jp-normalize --check master/*.csv
  jp-normalize --write --nfkc export.txt
`;

function fail(msg) {
  process.stderr.write(`error: ${msg}\n`);
  return 2;
}

function main(argv) {
  const args = argv.slice(2);
  if (args.includes('-h') || args.includes('--help')) {
    process.stdout.write(HELP);
    return 0;
  }
  if (args.includes('-v') || args.includes('--version')) {
    process.stdout.write(`${VERSION}\n`);
    return 0;
  }
  const options = {};
  let check = false;
  let write = false;
  const files = [];
  for (const a of args) {
    if (a === '--nfkc') options.nfkc = true;
    else if (a === '--no-kana') options.kana = false;
    else if (a === '--no-ascii') options.ascii = false;
    else if (a === '--keep-space') options.space = false;
    else if (a === '--wave-dash') options.waveDash = true;
    else if (a === '--check') check = true;
    else if (a === '--write') write = true;
    else if (a.startsWith('--')) return fail(`unknown option: ${a}`);
    else files.push(a);
  }
  if (write && files.length === 0) return fail('--write requires file arguments');
  if (write && check) return fail('--write and --check cannot be combined');

  if (files.length === 0) {
    const input = readFileSync(0, 'utf8');
    const output = normalizeText(input, options);
    if (check) {
      const n = countChangedLines(input, output);
      if (n > 0) {
        process.stderr.write(`<stdin>: ${n} line(s) would change\n`);
        return 1;
      }
      return 0;
    }
    process.stdout.write(output);
    return 0;
  }

  let anyChange = false;
  for (const file of files) {
    let input;
    try {
      input = readFileSync(file, 'utf8');
    } catch (err) {
      return fail(`cannot read ${file}: ${err.message}`);
    }
    const output = normalizeText(input, options);
    if (check) {
      const n = countChangedLines(input, output);
      if (n > 0) {
        anyChange = true;
        process.stdout.write(`${file}: ${n} line(s) would change\n`);
      }
    } else if (write) {
      if (output !== input) writeFileSync(file, output, 'utf8');
    } else {
      process.stdout.write(output);
    }
  }
  return check && anyChange ? 1 : 0;
}

process.exit(main(process.argv));
