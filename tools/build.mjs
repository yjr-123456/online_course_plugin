import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { Script } from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => readFile(resolve(root, name), 'utf8');
const { version } = JSON.parse(await read('package.json'));
const metadata = [
  '// ==UserScript==',
  '// @name         Course PiP · 智慧树与雨课堂',
  '// @namespace    course-pip.local',
  '// @version      ' + version,
  '// @description  智慧树互动小窗、随堂练习与雨课堂视频连播',
  '// @license      MIT',
  '// @match        https://studyvideoh5.zhihuishu.com/stuStudy*',
  '// @match        https://*.yuketang.cn/ai-workspace/lms-graph/*',
  '// @grant        none',
  '// @sandbox      raw',
  '// @run-at       document-idle',
  '// @noframes',
  '// ==/UserScript==',
  '',
].join('\n');
async function compile(minify, entry = 'src/main.js') {
  const result = await build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    format: 'iife',
    target: 'es2022',
    define: { __VERSION__: JSON.stringify(version) },
    charset: 'utf8',
    loader: { '.css': 'text' },
    legalComments: 'none',
    write: false,
    minify,
  });
  const js = result.outputFiles[0].text;
  new Script(js);
  return js;
}
const userscript = metadata + (await compile(false));
const bookmark =
  'javascript:' + encodeURIComponent('void ' + (await compile(true)).trim()).replaceAll("'", '%27');
new Script(decodeURIComponent(bookmark.slice('javascript:'.length)));
const html = (await read('tools/install.html'))
  .replaceAll('@@VERSION@@', version)
  .replace('@@BOOKMARK@@', () => bookmark);
if (!process.argv.includes('--check')) await mkdir(resolve(root, 'dist/deepseek'), { recursive: true });
for (const [file, data] of [
  ['dist/course-pip.user.js', userscript],
  ['dist/install.html', html],
  [
    'dist/deepseek/manifest.json',
    (await read('src/extension/manifest.json')).replace('@@VERSION@@', version),
  ],
  ['dist/deepseek/popup.html', await read('src/extension/popup.html')],
  ['dist/deepseek/popup.js', await read('src/extension/popup.js')],
  ['dist/deepseek/content.js', await compile(false, 'src/extension/content.js')],
  ['dist/deepseek/worker.js', await compile(false, 'src/extension/worker.js')],
]) {
  if (process.argv.includes('--check')) {
    if ((await read(file)) !== data) throw Error(file + ' 已过期，请运行 npm run build');
  } else await writeFile(resolve(root, file), data, 'utf8');
  console.log(file, Buffer.byteLength(data), 'bytes');
}
