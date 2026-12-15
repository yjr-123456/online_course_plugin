import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { resolve } from 'node:path';

test('加载 MV3 扩展，验证建议、自动作答、限额、拒答和会话清除', async (t) => {
  const path = resolve('dist/deepseek');
  const context = await chromium.launchPersistentContext('', {
    headless: true,
    channel: 'chromium',
    ...(process.env.PIP_CHROMIUM ? { executablePath: process.env.PIP_CHROMIUM } : {}),
    args: ['--disable-extensions-except=' + path, '--load-extension=' + path],
  });
  t.after(() => context.close());
  context.setDefaultTimeout(7500);
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  // Only synthetic responses. A randomly generated placeholder is used for the test credential.
  await worker.evaluate(() => {
    self.sent = [];
    self.fetch = async (url, opts) => {
      const data = JSON.parse(JSON.parse(opts.body).messages[1].content);
      self.sent.push({ url, data });
      if (data.title.includes('旧题')) await new Promise((resolve) => setTimeout(resolve, 1600));
      const content = JSON.stringify({ letters: ['A'], reason: '二加二等于四' });
      return new Response(
        JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }),
      );
    };
  });
  const site = await context.newPage();
  site.on('pageerror', (err) => console.log(err.message));
  await site.route('**/*', (r) =>
    r.fulfill({
      contentType: 'text/html;charset=UTF-8',
      body: `<style>.el-dialog__wrapper{position:fixed;top:10px;left:380px}</style><div class="video-study">
 <video id="vjs_container_html5_api" muted></video>
 <div class="box-right"><ul class="list"><li class="video current_play"><span class="hour">1.1</span></li></ul></div>
 </div>`,
    }),
  );
  await site.goto('https://studyvideoh5.zhihuishu.com/stuStudy?recruitAndCourseId=demo');
  await site.evaluate(() => {
    const v = document.querySelector('video'),
      c = document.createElement('canvas');
    v.srcObject = c.captureStream(12);
    setInterval(() => c.getContext('2d').fillRect(0, 0, 10, 10), 80);
    window.show = (practice = true) => {
      const q = document.createElement('div');
      q.id = 'playTopic-dialog';
      q.className = 'dialog-test el-dialog__wrapper';
      q.innerHTML =
        '<div class="el-dialog" role="dialog"><div class="el-dialog__header">' +
        (practice ? '不影响作业和考试成绩' : '正式测验') +
        '</div><div class="topic-title"><span class="title-tit">【单选题】</span><p>2 + 2 等于多少？</p></div><div class="topic-list"><div class="topic-item"><button class="topic-option">A</button><b class="item-topic">4</b></div><div class="topic-item"><button class="topic-option">B</button><b class="item-topic">3</b></div></div><div class="el-dialog__footer"><button class="btn">提交</button><button class="btn">关闭</button></div></div>';
      const inner = q.firstElementChild;
      inner.querySelector('.topic-option').onclick = (e) => e.target.classList.add('active');
      inner.querySelector('.btn').onclick = () => {
        if (inner.querySelector('.active')) {
          window.answered = true;
          inner.insertAdjacentHTML('beforeend', '<div class="answer">正确答案：A</div>');
        }
      };
      inner.querySelector('.btn:last-child').onclick = () => q.remove();
      document.body.append(q);
      v.pause();
    };
  });
  await site.locator('#go').click();
  const pop = await context.newPage();
  await pop.goto('chrome-extension://' + id + '/popup.html');
  await pop.getByText('当前页未启用').waitFor();
  const tab = await pop.evaluate(
    async () => (await chrome.tabs.query({})).find((x) => x.id && x.index === 1)?.id,
  );
  assert.ok(tab);
  async function configure(mode, limit) {
    const resp = await pop.evaluate(
      async ({ tab, mode, limit }) =>
        chrome.runtime.sendMessage({
          type: 'save',
          tab,
          mode,
          limit,
          key: 'sk-' + crypto.randomUUID(),
        }),
      { tab, mode, limit },
    );
    assert.deepEqual(resp, { ok: true });
  }
  const count = () => worker.evaluate(() => self.sent.length);
  await configure('suggest', 2);
  await site.evaluate(() => window.show(false));
  await site.waitForTimeout(1750);
  assert.equal(await count(), 0);
  await site.locator('.btn').last().click();
  await site.waitForFunction(() => !document.querySelector('video').paused);
  await site.evaluate(() => window.show());
  await site.getByText(/DeepSeek · A 4/).waitFor();
  assert.equal(await count(), 1);
  assert.equal(await site.locator('.active').count(), 0);
  assert.equal(await site.evaluate(() => localStorage.length), 0);
  await site.locator('.btn').last().click();
  await site.waitForFunction(() => !document.querySelector('video').paused);
  await configure('auto', 1);
  await site.evaluate(() => window.show());
  await site.waitForFunction(() => window.answered);
  await site.waitForFunction(
    () => !document.querySelector('#playTopic-dialog') && !document.querySelector('video').paused,
  );
  assert.equal(await count(), 2);
  await site.evaluate(() => window.show());
  await site.getByText(/已达本次调用上限/).waitFor();
  assert.equal(await count(), 2);
  await site.locator('.btn').last().click();
  await site.waitForFunction(() => !document.querySelector('video').paused);
  await configure('auto', 4);
  await site.evaluate(() => {
    window.answered = false;
    window.show();
    document.querySelector('.topic-title p').innerText = '旧题';
  });

  for (let i = 0; i < 30 && (await count()) < 3; i++) await site.waitForTimeout(100);
  assert.equal(await count(), 3);
  await site.evaluate(() => {
    document.querySelector('.topic-title p').innerText = '新题';
    document.querySelector('.el-dialog__header').innerText = '正式考核';
  });
  await site.waitForTimeout(1950);
  assert.equal(await site.locator('.active').count(), 0);
  assert.equal(await count(), 3);
  await site.locator('.btn').last().click();
  await site.waitForFunction(() => !document.querySelector('video').paused);
  const [mini] = await Promise.all([context.waitForEvent('page'), site.locator('#pip').click()]);
  await mini.locator('#sheet').waitFor({ state: 'attached' });
  await site.evaluate(() => window.show());
  await mini.locator('.answer').waitFor();
  await site.waitForFunction(() => window.answered);
  await site.waitForFunction(
    () => !document.querySelector('#playTopic-dialog') && !document.querySelector('video').paused,
  );
  assert.equal(await count(), 4);
  await mini.close();
  await pop.locator('#clear').click();
  await pop.getByText('已关闭并清除密钥').waitFor();
  assert.equal(
    await worker.evaluate(async () => Object.keys(await chrome.storage.session.get()).length),
    0,
  );
});
