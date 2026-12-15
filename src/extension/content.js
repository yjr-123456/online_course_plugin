import { getRoute } from '../routes.js';
import { mountTree } from '../zhihuishu.js';
import { validateQuestion } from './deepseek.js';

function connect(signal, status) {
  let mode = 'off',
    nonce = '',
    entry = null,
    activeQuestion = '',
    observed = 0;
  const label = () => (mode === 'auto' ? '自动作答' : mode === 'suggest' ? '仅建议' : '关闭');
  const setStatus = () =>
    status('DeepSeek · ' + label() + (mode === 'off' ? '（点扩展图标设置）' : ' · 需开始连播'));
  const send = (message) => chrome.runtime.sendMessage({ ...message, nonce });
  const reset = () => {
    entry = null;
    observed = 0;
    activeQuestion = '';
  };
  function onMessage(m, sender, respond) {
    if (sender.id !== chrome.runtime.id) return;
    if (m.type === 'ready') respond({ nonce });
    if (m.type === 'mode') {
      reset();
      mode = m.mode;
      nonce = m.nonce;
      setStatus();
      respond(true);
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
          if (Number.isInteger(reply?.left))
            status('DeepSeek · ' + label() + ' · 剩余 ' + reply.left + ' 次');
        })
        .catch(() => {
          if (request === entry) request.reply = { error: '扩展连接已断开，请刷新' };
        });
    }
    const reply = entry?.reply;
    if (!reply) return { pending: true };
    if (reply.error) return { error: reply.error };
    return {
      selected: reply.letters.map((x) => input.choices[x.charCodeAt(0) - 65]),
      reason: reply.reason,
      auto: mode === 'auto',
    };
  }
  return { resolve, reset, auto: () => mode === 'auto', enabled: () => mode !== 'off' };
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
