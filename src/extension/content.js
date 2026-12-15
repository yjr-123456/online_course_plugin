import { getRoute } from '../routes.js';
import { mountTree } from '../zhihuishu.js';
import { validateQuestion } from './deepseek.js';

function connect(signal, status, onMode) {
  let mode = 'off',
    nonce = '',
    entry = null,
    activeQuestion = '',
    observed = 0,
    retries = 0,
    running = false,
    left = null;
  const label = () =>
    ({ auto: '自动作答', retry: '作答并重试', suggest: '仅建议' })[mode] || '关闭';
  const setStatus = () =>
    status(
      'DeepSeek · ' +
        label() +
        (mode === 'off'
          ? '（点扩展图标设置）'
          : !running
            ? ' · 需开始连播'
            : left === null
              ? ' · 已就绪'
              : ' · 剩余 ' + left + ' 次'),
    );
  const send = (message) => chrome.runtime.sendMessage({ ...message, nonce });
  const reset = () => {
    entry = null;
    observed = 0;
    retries = 0;
    activeQuestion = '';
  };
  function onMessage(m, sender, respond) {
    if (sender.id !== chrome.runtime.id) return;
    if (m.type === 'ready') respond({ nonce });
    if (m.type === 'mode') {
      reset();
      mode = m.mode;
      nonce = m.nonce;
      left = null;
      setStatus();
      respond(true);
      onMode?.();
    }
  }
  chrome.runtime.onMessage.addListener(onMessage);
  setStatus();
  signal.addEventListener(
    'abort',
    () => {
      if (nonce) send({ type: 'stop' }).catch(() => {});
      chrome.runtime.onMessage.removeListener(onMessage);
      reset();
    },
    { once: true },
  );
  function resolve(input, now) {
    if (mode === 'off') return null;
    const question = validateQuestion(input);
    if (!question) return { error: '题型或内容不适用，请手动作答' };
    const id = JSON.stringify(question);
    if (activeQuestion !== id) {
      reset();
      activeQuestion = id;
      observed = now;
    }
    if (!entry && now - observed >= 800) {
      const request = {};
      entry = request;
      send({ type: 'answer', question })
        .then((reply) => {
          if (signal.aborted || request !== entry) return;
          request.reply = reply || { error: '未收到答复，请重新启用' };
          if (Number.isInteger(reply?.left)) {
            left = reply.left;
            setStatus();
          }
        })
        .catch(() => {
          if (request === entry) request.reply = { error: '扩展连接已断开，请刷新' };
        });
    }
    const reply = entry?.reply;
    if (!reply) return { pending: true };
    if (reply.error) {
      if (mode === 'retry' && reply.retryable && reply.left > 0) {
        if (!entry.retryAt) entry.retryAt = now + Math.min(60000, 5000 * 2 ** retries++);
        if (now >= entry.retryAt) {
          entry = null;
          return { pending: true };
        }
        return {
          error: reply.error + '，' + Math.ceil((entry.retryAt - now) / 1000) + ' 秒后重试',
          retrying: true,
        };
      }
      return { error: reply.error + (reply.left === 0 ? '，已到调用上限' : '') };
    }
    return {
      selected: reply.letters.map((x) => input.choices[x.charCodeAt(0) - 65]),
      reason: reply.reason,
      auto: mode === 'auto' || mode === 'retry',
    };
  }
  return {
    resolve,
    reset,
    setRunning(value) {
      running = value;
      setStatus();
    },
    auto: () => mode === 'auto' || mode === 'retry',
    retrying: () => mode === 'retry',
    enabled: () => mode !== 'off',
  };
}
let course = null,
  controller;
function refresh() {
  const route = getRoute(location);
  const id = route?.platform === 'tree' ? route.id : null;
  if (course === id) return;
  controller?.abort();
  course = id;
  if (!id) return;
  controller = new AbortController();
  mountTree(course, controller.signal, connect);
}
refresh();
setInterval(refresh, 700);
