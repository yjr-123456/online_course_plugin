import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
test('仅在已授权的互动小窗逐步作答，答错重试，答对才关闭', async (t) => {
  const dir = resolve('dist/deepseek');
  const context = await chromium.launchPersistentContext('', {
    headless: true,

    channel: 'chromium',
    ...(process.env.PIP_CHROMIUM ? { executablePath: process.env.PIP_CHROMIUM } : {}),
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir],
  });
  t.after(() => context.close());
  context.setDefaultTimeout(9000);
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  await worker.evaluate(() => {
    self.sent = [];
    self.fetch = async (url, opts) => {
      const q = JSON.parse(JSON.parse(opts.body).messages[1].content);
      self.sent.push(q);
      if (self.failOnce) {
        self.failOnce = false;
        return new Response('', { status: 503 });
      }
      const letters = q.kind === '多选题' ? ['A', 'B'] : q.wrong ? ['B'] : ['A'];
      const content = JSON.stringify({ letters, reason: '测试' });
      return new Response(
        JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }),
      );
    };
  });
  const site = await context.newPage();
  await site.route('**/*', (r) =>
    r.fulfill({
      contentType: 'text/html;charset=utf-8',
      body: '<title>练习重答测试</title><div class="video-study"><video muted id="vjs_container_html5_api"></video><div class="box-right"><ul class="list"><li class="video current_play"><span class="hour">1.1</span><span class="catalogue_title">本地联调</span></li></ul></div></div>',
    }),
  );
  await site.goto('https://studyvideoh5.zhihuishu.com/stuStudy?recruitAndCourseId=demo');
  await site.evaluate(() => {
    const v = document.querySelector('video'),
      c = document.createElement('canvas');
    v.srcObject = c.captureStream(10);
    setInterval(() => c.getContext('2d').fillRect(0, 0, 10, 10), 90);
    window.show = (mode) => {
      window.actions = [];
      v.pause();
      const q = document.createElement('div');
      q.id = 'playTopic-dialog';
      q.className = 'dialog-test el-dialog__wrapper';
      const multi = mode === 'multi';
      q.innerHTML =
        '<div class="el-dialog" role="dialog"><div class="el-dialog__header">不影响作业和考试成绩</div>' +
        '<div class="topic-title"><b class="title-tit">' +
        (multi ? '【多选题】' : '【单选题】') +
        '</b><p>' +
        (multi ? '哪些是整数？' : '2+2等于几？') +
        '</p></div>' +
        '<div class="topic-list"></div><div class="feedback"></div><div class="el-dialog__footer"><button class="btn" hidden>重试</button><button class="btn">关闭</button></div></div>';
      const inner = q.firstChild;
      const [retry, close] = inner.querySelectorAll('button');
      const feedback = inner.querySelector('.feedback');
      const list = inner.querySelector('.topic-list');
      for (const [i, x] of ['3', '4'].entries()) {
        const letter = 'AB'[i];
        const row = document.createElement('div');
        row.className = 'topic-item';
        row.innerHTML =
          '<div><svg aria-hidden="true" class="icon topic-option"><use href="#iconxuan"></use></svg></div><span>' +
          letter +
          '.</span><div class="item-topic">' +
          x +
          '</div>';
        row.onclick = () => {
          window.actions.push(letter);
          row.querySelector('svg').classList.add('active');
          if (multi && !i) return;
          if (i) {
            feedback.innerHTML =
              '<div class="answer">正确答案：' + (multi ? 'A,B' : 'B') + '</div>';
          } else {
            feedback.innerHTML =
              '<div class="error-answer-tips">回答错误</div>' +
              (mode === 'unknown' ? '' : '<div class="answer">正确答案：B</div>');
            retry.hidden = mode === 'locked';
          }
        };
        list.append(row);
      }
      retry.onclick = () => {
        window.actions.push('retry');
        retry.hidden = true;
        feedback.replaceChildren();
        list.querySelectorAll('.active').forEach((x) => x.classList.remove('active'));
      };
      close.onclick = () => {
        window.actions.push('close');
        q.remove();
      };
      document.body.append(q);
    };
  });
  const popup = await context.newPage();
  await popup.goto('chrome-extension://' + new URL(worker.url()).host + '/popup.html');
  await popup.getByText('当前页未启用').waitFor();
  async function mode(value) {
    const reply = await popup.evaluate(async (mode) => {
      const tab = (await chrome.tabs.query({})).find((x) => x.index === 1);
      return chrome.runtime.sendMessage({
        type: 'save',
        mode,
        tab: tab.id,
        key: 'sk-' + crypto.randomUUID(),
        limit: 10,
      });
    }, value);
    assert.deepEqual(reply, { ok: true });
  }
  await mode('retry');
  await site.bringToFront();
  const [mini] = await Promise.all([context.waitForEvent('page'), site.locator('#pip').click()]);
  await mini.getByText('停止连播').waitFor();
  await site.getByText(/作答并重试 · 已就绪/).waitFor();
  const count = () => worker.evaluate(() => self.sent.length);
  const check = async (name, sequence) => {
    await site.evaluate((m) => window.show(m), name);
    await site.waitForFunction((n) => window.actions.length >= n, sequence.length, {
      timeout: 18000,
    });
    assert.deepEqual(await site.evaluate(() => window.actions), sequence);
    if (sequence.at(-1) === 'close')
      await site.waitForFunction(() => !document.querySelector('video').paused);
  };
  await check('known', ['A', 'retry', 'B', 'close']);
  assert.equal(await count(), 1);
  await check('multi', ['A', 'B', 'close']);
  assert.equal(await count(), 2);

  await check('unknown', ['A', 'retry', 'B', 'close']);
  assert.deepEqual(await worker.evaluate(() => self.sent.at(-1).wrong), ['A']);
  assert.equal(await count(), 4);
  await check('locked', ['A']);
  await mini.getByText(/页面未提供重答按钮/).waitFor();
  await site.waitForTimeout(3000);
  assert.deepEqual(await site.evaluate(() => window.actions), ['A']);
  await mini.getByText('关闭', { exact: true }).click();
  await site.waitForFunction(() => !document.querySelector('video').paused);
  await site.evaluate(() => window.show('known'));
  await mini.getByText(/正在分析随堂练习/).waitFor();
  await mode('off');
  await site.waitForTimeout(2200);
  assert.deepEqual(await site.evaluate(() => window.actions), []);
  await mini.getByText('关闭', { exact: true }).click();
  await site.waitForFunction(() => !document.querySelector('video').paused);
  await mode('retry');
  await worker.evaluate(() => {
    self.failOnce = true;
  });
  const before = await count();
  await site.evaluate(() => window.show('multi'));
  await mini.getByText(/秒后重试/).waitFor();
  await site.waitForFunction(() => window.actions.includes('close'), null, { timeout: 16000 });
  assert.equal(await count(), before + 2);
  await site.waitForFunction(() => !document.querySelector('video').paused);
  await site.evaluate(() => window.show('multi'));
  await mini.getByText(/正在分析随堂练习/).waitFor();
  await mini.locator('.topic-item').last().click();
  await site.waitForTimeout(3200);
  assert.deepEqual(await site.evaluate(() => window.actions), ['B']);
});
