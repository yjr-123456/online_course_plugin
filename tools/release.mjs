import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
if (git('status', '--porcelain')) throw Error('请先提交本次改动，再从干净工作区导出。');
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('版本号应为三段数字');
const out = join(root, 'release');
await mkdir(out, { recursive: true });
const base = 'course-pip-' + version;
const sums = [];
for (const [suffix, paths] of [
  ['source', []],
  ['deepseek', ['LICENSE', 'DEEPSEEK.md', 'dist/deepseek']],
  ['install', ['LICENSE', 'dist/install.html', 'dist/course-pip.user.js']],
]) {
  const filename = base + '-' + suffix + '.zip';
  const path = join(out, filename);
  git('archive', '--format=zip', '--prefix=' + base + '/', '--output=' + path, 'HEAD', '--', ...paths);
  const digest = createHash('sha256')
    .update(await readFile(path))
    .digest('hex');
  sums.push(digest + '  ' + filename);
}
await writeFile(join(out, 'SHA256SUMS.txt'), sums.join('\n') + '\n');
console.log(sums.join('\n'));
