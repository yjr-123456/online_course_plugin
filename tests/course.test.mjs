import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { getRoute } from '../src/routes.js';

const tree = 'https://studyvideoh5.zhihuishu.com/stuStudy?recruitAndCourseId=demo';
const rain = 'https://demo.yuketang.cn/ai-workspace/lms-graph/100/video/1';
const script = await readFile('dist/course-pip.user.js', 'utf8');
const install = await readFile('dist/install.html', 'utf8');
const bookmark = decodeURIComponent(install.match(/href="javascript:([^"]+)"/)[1]);
const html = `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:15px}video{width:320px}
.el-dialog__wrapper{position:fixed;inset:0;background:white;z-index:30}
</style><div class="video-study"><div class="learning-space-control-unit"></div>
<div id="outContainer" class="learning-center-player"></div>
<div class="box-right"><ul class="list">
<li class="video current_play"><b class="hour">1.1</b><span class="catalogue_title">颜色与形状</span></li>
<li class="chapter-test">测验</li><li class="video locked"><b class="hour">1.2</b></li>
<li class="video"><b class="hour">1.3</b><span class="catalogue_title">简单图案</span></li>
</ul></div></div>`;
let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.PIP_BROWSER || 'chrome', headless: true });
});
after(async () => {
  await browser?.close();
});

async function fixture(t, url = tree, source = script) {
  const context = await browser.newContext();
  const errors = [];
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  context.on('page', (page) => page.on('pageerror', (e) => errors.push(e.message)));
  // Fulfil every request locally. No platform account, video or network access is needed.
  await context.route('**/*', (r) =>
    r.fulfill({ body: html, contentType: 'text/html;charset=utf-8' }),
  );
  const p = await context.newPage();
  p.setDefaultTimeout(7000);
  await p.goto(url);
  await p.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    setInterval(() => {
      ctx.fillStyle = '#155f70';
      ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = '#92efce';
      ctx.beginPath();
      ctx.arc(160, 90, 35, 0, Math.PI * 2);
      ctx.fill();
    }, 50);
    window.replaceVideo = () => {
      const v = document.createElement('video');
      v.muted = true;
      v.id = 'vjs_container_html5_api';
      v.srcObject = canvas.captureStream(12);
      document.querySelector('#outContainer').replaceChildren(v);
      return v;
    };
    window.replaceVideo();
    window.original = document.querySelector('li.video:last-child');
    window.original.onclick = (e) => {
      window.wasUserClick = e.isTrusted;
      document.querySelector('.current_play').classList.remove('current_play');
      e.currentTarget.classList.add('current_play');
      window.replaceVideo();
    };
    window.showQuiz = (practice = true) => {
      const q = document.createElement('div');
      q.className = 'dialog-test el-dialog__wrapper';
      q.id = 'playTopic-dialog';
      q.innerHTML =
        '<div role="dialog" class="el-dialog"><div class="el-dialog__header">' +
        (practice ? '这道练习不会影响作业和考试成绩' : '正式测验') +
        '</div><div class="topic-title"><b class="title-tit">【单选题】</b><p>画面中的形状是什么？</p></div>' +
        '<div class="topic-list"><div class="topic-item"><button class="topic-option">A</button><span class="item-topic">圆形</span></div>' +
        '<div class="topic-item"><button class="topic-option">B</button><span class="item-topic">方形</span></div></div>' +
        '<div class="el-dialog__footer"><button class="btn">关闭</button></div></div>';
      window.question = q.firstElementChild;
      q.querySelector('.btn').onclick = () => q.remove();
      q.querySelector('.topic-option').onclick = (e) => {
        e.target.classList.add('active');
        window.question.insertAdjacentHTML('beforeend', '<div class="answer">正确答案：A</div>');
      };
      document.body.append(q);
      document.querySelector('video').pause();
    };
  });
  await p.addScriptTag({ content: source });
  return p;
}
async function openMini(p) {
  const [w] = await Promise.all([
    p.context().waitForEvent('page', { timeout: 7000 }),
    p.locator('#pip').click(),
  ]);
  w.setDefaultTimeout(7000);
  await w.setViewportSize({ width: 520, height: 346 });
  await w.locator('#next li').waitFor({ state: 'attached' });
  return w;
}

test('只在支持的 HTTPS 课程路径启用', () => {
  assert.equal(getRoute(new URL(tree)).id, 'demo');
  assert.equal(getRoute(new URL(rain)).platform, 'rain');
  for (const invalid of [
    tree.split('?')[0],
    tree.replace('https:', 'http:'),
    rain.replace('demo.', 'bad'),
    rain.replace('100', 'wrong'),
    rain.replace('cn/', 'cn.invalid/'),
  ]) {
    assert.equal(getRoute(new URL(invalid)), null);
  }
});

test('书签重复点击只展开一个面板，切课后重置状态', async (t) => {
  const p = await fixture(t, tree, bookmark);
  await p.locator('#mini').click();
  await p.addScriptTag({ content: bookmark });
  assert.equal(await p.locator('#course-pip-panel').count(), 1);
  assert.equal(await p.locator('#go').isVisible(), true);
  await p.locator('#remember').check();
  await p.evaluate(() => history.pushState({}, '', '?recruitAndCourseId=second'));
  await p.waitForFunction(
    () =>
      !document.querySelector('#course-pip-panel').shadowRoot.getElementById('remember').checked,
  );
  await p.evaluate(() => history.pushState({}, '', '/outside'));
  await p.locator('#course-pip-panel').waitFor({ state: 'detached' });
});

test('互动小窗保留原控件，练习关闭后恢复，支持换播放器与末节', async (t) => {
  const p = await fixture(t);
  await p.locator('#go').click();
  const w = await openMini(p);
  assert.ok(
    await p.evaluate(
      () => documentPictureInPicture.window.document.querySelector('#next li') === window.original,
    ),
  );
  if (process.env.PIP_PREVIEW === '1') {
    await w.waitForFunction(() => document.querySelector('canvas').width === 320);
    await w.screenshot({ path: 'docs/player.png' });
  }
  await p.evaluate(() => window.showQuiz());
  await w.locator('#sheet .topic-option').first().click();
  await w.locator('.answer').waitFor();
  if (process.env.PIP_PREVIEW === '1') {
    await w.locator('[data-on]').waitFor();
    await w.screenshot({ path: 'docs/quiz.png' });
  }
  assert.equal(await w.locator('#next li').count(), 0);
  await w.locator('.btn').click();
  await p.waitForFunction(() => !document.querySelector('video').paused);
  assert.equal(await p.evaluate(() => localStorage.length), 0);
  await w.locator('#next').click();
  await p.waitForFunction(() => window.wasUserClick && !document.querySelector('video').paused);
  await w.locator('#next[aria-disabled=true]').waitFor();
  await w.close();
  await p.waitForFunction(
    () =>
      document.querySelector('#course-pip-panel').shadowRoot.getElementById('pip').textContent ===
      '互动小窗',
  );
});

test('正式测验留在原页，关闭小窗会还原练习和目录项', async (t) => {
  const p = await fixture(t);
  const w = await openMini(p);
  await p.evaluate(() => window.showQuiz(false));
  await w.locator('#notice').waitFor();
  assert.ok(await p.locator('.el-dialog').isVisible());
  assert.ok(await w.locator('#sheet').isHidden());
  await p.locator('.btn').click();
  await p.evaluate(() => window.showQuiz());
  await w.locator('.topic-item').first().waitFor();
  await w.locator('#back').click();
  await p.locator('.topic-item').first().waitFor();
  assert.ok(
    await p.evaluate(
      () =>
        document.querySelector('li.video:last-child') === window.original &&
        document.querySelector('.el-dialog') === window.question,
    ),
  );
});

test('本地练习反馈需要主动开启，且可以清除', async (t) => {
  const p = await fixture(t);
  await p.locator('#go').click();
  await p.locator('#remember').check();
  await p.evaluate(() => window.showQuiz());
  await p.locator('.topic-option').first().click();
  await p.waitForFunction(() => localStorage.length === 1);
  await p.locator('.btn').click();
  await p.waitForFunction(() => !document.querySelector('video').paused);
  await p.evaluate(() => window.showQuiz());
  await p.getByText(/参考答案 · A 圆形/).waitFor();
  assert.equal(await p.locator('.answer').count(), 0);
  await p.locator('#forget').click();
  assert.equal(await p.evaluate(() => localStorage.length), 0);
});

test('雨课堂跳过测验、锁定与已完成条目，遇到对话框暂停', async (t) => {
  const p = await fixture(t, rain);
  await p.evaluate(() => {
    const ctrl = {
      navigationLeafList: [
        { id: 1, leaf_type: 0 },
        { id: 2, leaf_type: 6 },
        { id: 3, leaf_type: 0, locked: true },
        { id: 4, leaf_type: 0 },
        { id: 5, leaf_type: 0 },
      ],
      handleUnitChange(item) {
        history.pushState({}, '', String(item.id));
        window.replaceVideo();
      },
    };
    document.querySelector('.learning-space-control-unit').__vue__ = {
      _setupProxy: ctrl,
      $store: { state: { aiCloudStore: { progressInfo: { leaf_schedules: { 4: 1 } } } } },
    };
  });
  await p.locator('#go').click();
  await p.waitForFunction(() => !document.querySelector('video').paused);
  await p.evaluate(() =>
    Object.defineProperty(document.querySelector('video'), 'ended', { value: true }),
  );
  await p.waitForURL('**/video/5', { timeout: 10000 });
  await p.waitForFunction(() => !document.querySelector('video').paused);
  await p.evaluate(() =>
    document.body.insertAdjacentHTML(
      'beforeend',
      '<dialog open style="width:200px;height:100px">示例</dialog>',
    ),
  );
  await p.waitForFunction(() => document.querySelector('video').paused);
  assert.equal(await p.locator('#go').innerText(), '开始连播');
});

test('小窗开启自动下一节后只在当前视频结束时切一次', async (t) => {
  const p = await fixture(t);
  const w = await openMini(p);
  await w.locator('#advance').check();
  await p.getByRole('button', { name: '停止连播' }).waitFor();
  await p.waitForFunction(() => !document.querySelector('video').paused);
  assert.equal(await p.locator('#advance').isChecked(), true);
  await p.evaluate(() => {
    window.n = 0;
    window.original.addEventListener('click', () => window.n++);
    Object.defineProperty(document.querySelector('video'), 'ended', { value: true });
  });
  await p.waitForFunction(() => window.n === 1, null, { timeout: 11000 });
  await p.waitForFunction(() => !document.querySelector('video').paused);
  await w.locator('#next[aria-disabled=true]').waitFor();
  assert.equal(await p.locator('.current_play .hour').innerText(), '1.3');
  assert.equal(await p.evaluate(() => window.n), 1);
  await w.locator('#run').click();
  await p.getByRole('button', { name: '开始连播' }).waitFor();
});

test('小窗可用已匹配的非计分练习，选项由原页面确认', async (t) => {
  const p = await fixture(t);
  await p.locator('#go').click();
  await p.locator('#remember').check();
  await p.evaluate(() => window.showQuiz());
  await p.locator('.topic-option').first().click();
  await p.waitForFunction(() => localStorage.length === 1);
  await p.locator('.btn').click();
  await p.waitForFunction(() => !document.querySelector('video').paused);
  await p.locator('#auto').check();
  const w = await openMini(p);
  await p.evaluate(() => window.showQuiz());
  await w.locator('.answer').waitFor();
  await p.waitForFunction(
    () => !document.querySelector('#playTopic-dialog') && !document.querySelector('video').paused,
  );
});

test('小窗切换目录后等待新播放器，加载超过十二秒仍能续播', async (t) => {
  const p = await fixture(t);
  await p.locator('#go').click();
  const w = await openMini(p);
  await p.evaluate(() => {
    window.original.onclick = (event) => {
      document.querySelector('.current_play').classList.remove('current_play');
      event.currentTarget.classList.add('current_play');
      document.querySelector('video').remove();
      const now = Date.now;
      Date.now = () => now() + 13000;
    };
  });
  await w.locator('#next').click();
  await w.getByText('正在切换到 1.3').waitFor();
  await p.waitForTimeout(1100);
  assert.equal(await p.locator('#go').innerText(), '停止连播');
  await p.evaluate(() => { window.replaceVideo(); });
  await p.waitForFunction(() => !document.querySelector('video').paused);
  await w.locator('#notice').waitFor({ state: 'hidden' });
  assert.equal(await p.locator('#go').innerText(), '停止连播');
});
