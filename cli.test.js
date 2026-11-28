import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'cli.js');

function tmpFile(content) {
  const dir = mkdtempSync(join(tmpdir(), 'jp-normalize-'));
  const path = join(dir, 'data.txt');
  writeFileSync(path, content, 'utf8');
  return path;
}

test('CLI normalizes stdin to stdout', () => {
  const out = execFileSync('node', [CLI], { encoding: 'utf8', input: 'ﾀﾅｶ　１２３\n' });
  assert.equal(out, 'タナカ 123\n');
});

test('CLI normalizes a file to stdout without modifying it', () => {
  const path = tmpFile('ＡＢＣ\n');
  const out = execFileSync('node', [CLI, path], { encoding: 'utf8' });
  assert.equal(out, 'ABC\n');
  assert.equal(readFileSync(path, 'utf8'), 'ＡＢＣ\n');
});

test('CLI --write rewrites in place; --check reports and exits 1', () => {
  const path = tmpFile('ｱｲｳ\n');
  const check = spawnSync('node', [CLI, '--check', path], { encoding: 'utf8' });
  assert.equal(check.status, 1);
  assert.match(check.stdout, /1 line\(s\) would change/);
  assert.equal(readFileSync(path, 'utf8'), 'ｱｲｳ\n'); // untouched by --check
  execFileSync('node', [CLI, '--write', path]);
  assert.equal(readFileSync(path, 'utf8'), 'アイウ\n');
  const clean = spawnSync('node', [CLI, '--check', path], { encoding: 'utf8' });
  assert.equal(clean.status, 0);
});

test('CLI --nfkc via stdin; unknown option exits 2', () => {
  const out = execFileSync('node', [CLI, '--nfkc'], { encoding: 'utf8', input: '①番' });
  assert.equal(out, '1番');
  const res = spawnSync('node', [CLI, '--bogus'], { encoding: 'utf8' });
  assert.equal(res.status, 2);
});
