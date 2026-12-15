import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ask, parseReply, validateQuestion } from '../src/extension/deepseek.js';

const sample = { kind: '单选题', title: '水的化学式是？', choices: ['H2O', 'CO2'] };
const reply = (letters, reason = '分子组成') => ({
  choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ letters, reason }) } }],
});
test('限制题型、数量、长度和明显的个人信息', () => {
  for (const patch of [
    { kind: '简答题' },
    { choices: ['a'] },
    { choices: ['a', 'a'] },
    { title: 'test@example.com' },
    { title: 'x'.repeat(1601) },
    { title: 'https://example.org/' },
  ]) {
    assert.equal(validateQuestion({ ...sample, ...patch }), null);
  }
});
test('单选、判断和多选校验字母、数量、重复项和拒答', () => {
  assert.deepEqual(parseReply(reply(['A']), sample).letters, ['A']);
  assert.deepEqual(parseReply(reply(['A', 'B']), { ...sample, kind: '多选题' }).letters, ['A', 'B']);
  assert.ok(parseReply(reply(['A', 'B']), { ...sample, kind: '判断题' }).error);
  for (const bad of [[], ['A', 'B'], ['Z'], ['A', 'A'], ['AB'], ['<img>'], [1]])
    assert.ok(parseReply(reply(bad), sample).error);
  assert.ok(parseReply({}, sample).error);
});
test('请求只发送题型、题干和选项，拒绝重定向，错误不回显敏感内容', async () => {
  const controller = new AbortController();
  const output = await ask(
    'fake',
    { ...sample, cookie: 'never-send', courseId: 'omit' },
    controller.signal,
    async (url, cfg) => {
      assert.equal(url, 'https://api.deepseek.com/chat/completions');
      assert.equal(cfg.redirect, 'error');
      assert.equal(cfg.credentials, 'omit');
      const payload = JSON.parse(cfg.body);
      assert.deepEqual(JSON.parse(payload.messages[1].content), {
        ...sample,
        choices: ['A. H2O', 'B. CO2'],
      });
      return { ok: true, json: async () => reply(['A']) };
    },
  );
  assert.deepEqual(output.letters, ['A']);
  for (const status of [401, 402, 429, 500]) {
    const result = await ask('fake', sample, controller.signal, async () => ({ ok: false, status }));
    assert.ok(result.error && !result.error.includes('fake'));
  }
  const fail = await ask('fake', sample, controller.signal, async () => {
    throw Error('fake');
  });
  assert.ok(fail.error && !fail.error.includes('fake'));
});
test('普通用户脚本和书签均不包含 DeepSeek 接口或扩展权限', async () => {
  for (const file of ['dist/course-pip.user.js', 'dist/install.html']) {
    const source = await readFile(file, 'utf8');
    assert.doesNotMatch(source, /api\.deepseek\.com|chrome\.storage\.session|Bearer /);
  }
});
test('只传递本题已判错的有效组合，拒绝模型重复选择', () => {
  const multi = { ...sample, kind: '多选题', wrong: ['AB'] };
  assert.deepEqual(validateQuestion(multi), multi);
  assert.ok(parseReply(reply(['B', 'A']), multi).retryable);
  assert.deepEqual(parseReply(reply(['A']), multi).letters, ['A']);
  for (const wrong of [['AA'], ['C'], ['任意文本'], ['AB'], ['B', ''], 42]) {
    assert.equal(validateQuestion({ ...sample, wrong }), null);
  }
});
