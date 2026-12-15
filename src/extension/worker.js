import { ask, validateQuestion } from './deepseek.js';
import { getRoute } from '../routes.js';
const store = chrome.storage.session;
const popup = chrome.runtime.getURL('popup.html');
let active = null;
const ignore = () => {};
function notify(id, mode, nonce) {
  return chrome.tabs.sendMessage(id, { type: 'mode', mode, nonce }, { frameId: 0 });
}
async function settings(m) {
  const { config, key } = await store.get(['config', 'key']);
  if (m.type === 'state') {
    if (config && config.tab === m.tab) {
      const page = await chrome.tabs.sendMessage(m.tab, { type: 'ready' }, { frameId: 0 }).catch(ignore);
      if (page?.nonce === config.nonce)
        return { configured: !!key, mode: config.mode, left: config.left };
    }
    return { configured: !!key, mode: 'off' };
  }
  if (!['save', 'clear'].includes(m.type)) return { error: '操作无效' };
  const mode = m.mode,
    limit = m.limit;
  const enable = m.type === 'save' && mode !== 'off';
  if (
    enable &&
    (!Number.isInteger(m.tab) ||
      !['suggest', 'auto', 'retry'].includes(mode) ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100)
  )
    return { error: '请检查设置' };
  const credential = m.key || key;
  if (enable && (!credential || !/^sk-[A-Za-z0-9_-]{12,200}$/.test(credential)))
    return { error: '请填写有效的新密钥' };
  if (enable) {
    const ready = await chrome.tabs.sendMessage(m.tab, { type: 'ready' }, { frameId: 0 }).catch(ignore);
    if (!ready) return { error: '请先打开智慧树视频页并刷新，再从该页点扩展图标' };
  }
  active?.abort();
  await store.remove('config');
  if (config) await notify(config.tab, 'off', '').catch(ignore);
  if (m.type === 'clear') {
    await store.remove('key');
    return { ok: true };
  }
  if (!enable) return { ok: true };
  const nonce = crypto.randomUUID();
  await store.set({ key: credential, config: { mode, tab: m.tab, nonce, left: limit } });
  if (!(await notify(m.tab, mode, nonce).catch(ignore))) {
    await store.remove('config');
    return { error: '课程页已变化，请刷新后重试' };
  }
  return { ok: true };
}
async function handle(m, sender) {
  if (sender.id !== chrome.runtime.id) return;
  if (sender.url === popup) return settings(m);
  if (sender.frameId !== 0 || !sender.tab || getRoute(new URL(sender.url))?.platform !== 'tree') return;
  const { config, key } = await store.get(['config', 'key']);
  if (!config || !key || config.tab !== sender.tab.id || config.nonce !== m.nonce)
    return { error: '请在扩展中重新启用' };
  if (m.type === 'stop') {
    active?.abort();
    await store.remove('config');
    return { ok: true };
  }
  if (m.type !== 'answer' || !validateQuestion(m.question))
    return { error: '不支持的练习或可能含有敏感信息' };
  if (!config.left) return { error: '已达本次调用上限，请手动作答' };
  if (active) return { error: '上一题尚未完成，请手动作答' };
  const task = new AbortController();
  active = task;
  const timer = setTimeout(() => task.abort(), 22000);
  try {
    await store.set({ config: { ...config, left: config.left - 1 } });
    const reply = await ask(key, m.question, task.signal);
    return { ...reply, left: config.left - 1 };
  } finally {
    clearTimeout(timer);
    if (active === task) active = null;
  }
}
chrome.runtime.onMessage.addListener((m, sender, respond) => {
  handle(m, sender).then(respond, () => respond({ error: '扩展处理失败，请重新启用' }));
  return true;
});
chrome.tabs.onRemoved.addListener(async (id) => {
  const { config } = await store.get('config');
  if (config?.tab === id) {
    active?.abort();
    await store.remove('config');
  }
});
