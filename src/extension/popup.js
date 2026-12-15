const el = (id) => document.getElementById(id);
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const send = (m) => chrome.runtime.sendMessage({ ...m, tab: tab?.id });
async function refresh() {
  const s = await send({ type: 'state' });
  el('key').placeholder = s.configured ? '会话已配置，留空继续使用' : '请输入新密钥';
  el('mode').value = s.mode || 'off';
  el('message').textContent =
    s.mode === 'off' ? '当前页未启用' : '当前页剩余 ' + s.left + ' 次。重新应用会重置上限。';
}
async function update(type) {
  const mode = el('mode').value;
  const key = el('key').value.trim();
  el('key').value = '';
  if (type === 'save' && mode === 'off' && key) {
    el('message').textContent = '请先选择建议或自动模式，再填写密钥';
    return;
  }
  const res = await send({
    type,
    mode,
    limit: Number(el('limit').value),
    key: type === 'save' ? key : '',
  });
  if (res?.error) {
    el('message').textContent = res.error;
    return;
  }
  await refresh();
  if (type === 'clear') el('message').textContent = '已关闭并清除密钥';
}
const failed = () => {
  el('message').textContent = '无法连接扩展，请重新打开弹窗';
};
el('form').onsubmit = (e) => {
  e.preventDefault();
  update('save').catch(failed);
};
el('clear').onclick = () => update('clear').catch(failed);
refresh().catch(failed);
