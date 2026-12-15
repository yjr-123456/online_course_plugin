export function mountRain(base, signal) {
  const host = document.createElement('div');
  host.id = 'course-pip-panel';
  host.dataset.version = __VERSION__;
  host.style.cssText = 'position:fixed;bottom:16px;right:18px;z-index:2147483600';
  const ui = host.attachShadow({ mode: 'open' });
  ui.innerHTML = `<style>
    :host{all:initial}article{background:#102c40;color:white;box-shadow:0 5px 22px #16305138;
    border-radius:13px;padding:12px 15px;font:14px/1.55 "Microsoft Yahei",sans-serif}
    header{display:flex;align-items:center;justify-content:space-between;gap:15px}
    section{width:263px}p{margin:7px 0}small{color:#b9dce8;font-size:12px;display:block}
    button{font:inherit;cursor:pointer;background:#244961;color:white;border:none;padding:5px 10px;border-radius:7px}
    #go{background:#80e5cd;color:#07392e;font-weight:600}#mini{padding:0 6px}
    button:hover{filter:brightness(1.14)}label{cursor:pointer;font-size:12px}
    input{vertical-align:middle;accent-color:#80e5cd}footer{display:flex;gap:7px;margin:9px 0}
  </style><article><header><strong>课程连播</strong><button id="mini">收起</button></header>
  <section><p id="msg">打开视频后点「开始连播」</p><small id="info"></small>
  <footer><button id="go">开始连播</button><button id="pip">画中画</button></footer>
  <label><input type="checkbox" checked id="bg"> 遮挡暂停后尝试恢复</label>
  <small>后台播放是否计入进度以课程页面为准</small></section></article>`;
  document.body.append(host);
  const el = (x) => ui.getElementById(x);
  const say = (s) => {
    el('msg').textContent = s;
  };
  const control = () => document.querySelector('.learning-space-control-unit')?.__vue__?._setupProxy;
  const onVideo = () => location.pathname.startsWith(base + 'video/');
  const id = () => location.pathname.split('/').filter(Boolean).pop();
  const player = () =>
    [...document.querySelectorAll('.learning-center-player video, .learning-space-video video')]
      .filter((v) => v.getClientRects().length)
      .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  function catalog() {
    const c = control();
    const all = c?.navigationLeafList || [];
    const status =
      c?.router?.app?.$store?.state?.aiCloudStore?.progressInfo?.leaf_schedules ||
      document.querySelector('.learning-space-control-unit')?.__vue__?.$store?.state?.aiCloudStore
        ?.progressInfo?.leaf_schedules ||
      {};
    const videos = all.filter((x) => Number(x.leaf_type) === 0 && x.id && !x.isSelfTest);
    const available = videos.filter((x) => !x.locked && !x.is_locked && x.is_publish !== false);
    const done = (x) => {
      const v = status[x.id];
      return v === 1 || v?.status > 2 || (v?.status === undefined && v?.total > 0 && v.done === v.total);
    };
    return { c, videos, available, done };
  }
  function blocked() {
    return [
      ...document.querySelectorAll(
        'dialog[open],[role="dialog"],.el-message-box__wrapper,.el-dialog__wrapper,.v-modal,.captcha,.video-question,.xt_video_player_question,.question-mask,.exercise-iframe,.learning-center-player [class*="quiz"],.learning-center-player [class*="question-box"]',
      ),
    ].some(
      (e) =>
        e.getClientRects().length &&
        e.clientWidth > 40 &&
        e.clientHeight > 25 &&
        getComputedStyle(e).visibility !== 'hidden',
    );
  }
  let active = false,
    video = null,
    current = '',
    target = '',
    deadline = 0,
    endedAt = 0;
  let loss = 0,
    lastInput = 0,
    resumeAt = 0,
    waiting = false,
    attempt = 0,
    played = 0;
  const seen = new Set(),
    check = [];
  function stop(message, pause = false) {
    active = false;
    attempt++;
    waiting = false;
    target = '';
    endedAt = resumeAt = loss = 0;
    if (pause && video?.isConnected && !video.paused) video.pause();
    el('go').textContent = '开始连播';
    say(message);
  }
  function play(v) {
    if (!active || blocked()) return stop('请先处理页面提示，再开始连播', true);
    const token = ++attempt;
    waiting = true;
    deadline = Date.now() + 30000;
    say('正在启动播放器…');
    v.play()
      .then(() => {
        if (token !== attempt || !active) return;
        waiting = false;
        say('正在播放');
      })
      .catch(() => {
        if (token === attempt) stop('浏览器暂未允许播放，请点视频再开始连播');
      });
  }
  function attach(v) {
    video = v;
    current = id();
    target = '';
    endedAt = resumeAt = loss = 0;
    if (v.ended) endedAt = Date.now();
    else play(v);
  }
  function advance() {
    const { c, available, done } = catalog();
    const pos = available.findIndex((x) => String(x.id) === current);
    if (pos < 0 || !c?.handleUnitChange) return stop('未读到目录，已停止。请刷新课程页后重试');
    const rate = document.querySelector('.rate-detail .text')?.textContent.trim() || '';
    if (!done(available[pos]) && !/已完成|completed/i.test(rate)) check.push(current);
    seen.add(current);
    played++;
    const next = available
      .slice(pos + 1)
      .concat(available.slice(0, pos))
      .find((x) => !seen.has(String(x.id)) && !done(x));
    if (!next)
      return stop(
        '本轮播完 ' +
          played +
          ' 节，目录内没有其他可播视频。' +
          (check.length ? '有 ' + check.length + ' 节需核对完成度。' : ''),
      );
    target = String(next.id);
    deadline = Date.now() + 30000;
    endedAt = 0;
    say('正在切换到下一个视频…');
    try {
      c.handleUnitChange(next);
    } catch {
      stop('切换失败，请从目录打开下一节');
    }
  }
  function tick() {
    host.hidden = !onVideo();
    const now = Date.now();
    if (!onVideo()) {
      if (active) stop('已离开视频页');
      return;
    }
    const { videos, available, done } = catalog();
    const rate = document.querySelector('.rate-detail .text')?.textContent.trim() || '';
    const info =
      '目录 ' +
      videos.length +
      ' 节 · 已完成 ' +
      available.filter(done).length +
      ' 节' +
      (rate ? ' · 本节' + rate : '');
    if (el('info').textContent !== info) el('info').textContent = info;
    if (!active) return;
    if (blocked()) return stop('检测到题目或弹窗，处理后请重新开始', true);
    if (target) {
      if (now > deadline) return stop('下一节未能加载，请检查网络或课程限制');
      if (id() !== target && id() !== current) return stop('手动切换后已停止连播');
      const v = player();
      if (
        id() === target &&
        v &&
        !v.ended &&
        v.readyState >= 1 &&
        String(control()?.leafInfo?.id ?? id()) === target
      )
        attach(v);
      return;
    }
    if (id() !== current || !video?.isConnected) return stop('视频已切换，请重新开始');
    if (waiting && now > deadline) return stop('请返回视频页，点击播放后继续');
    if (video.error) return stop('视频加载失败，请检查网络');
    if (video.ended && !endedAt) {
      endedAt = now;
      say('本节已播完，正在等待进度更新…');
    }
    if (endedAt) {
      if (!video.ended) return stop('检测到重新播放，已停止连播');
      if (now - endedAt >= 4000) advance();
    } else if (resumeAt && now >= resumeAt) {
      resumeAt = 0;
      loss = 0;
      if (video.paused && el('bg').checked) play(video);
      else if (video.paused) stop('已暂停');
    }
  }
  function lost() {
    if (active && !target && video && !video.ended) loss = Date.now();
  }
  window.addEventListener(
    'blur',
    (e) => {
      if (e.target === window) lost();
    },
    { capture: true, signal },
  );
  window.addEventListener(
    'focus',
    (e) => {
      if (e.target === window) lost();
    },
    { capture: true, signal },
  );
  document.addEventListener('visibilitychange', lost, { capture: true, signal });
  for (const type of ['pointerdown', 'keydown'])
    document.addEventListener(
      type,
      (e) => {
        if (
          e.isTrusted &&
          e.target !== host &&
          (e.type === 'pointerdown' || [' ', 'k', 'K', 'MediaPlayPause', 'MediaPause'].includes(e.key))
        )
          lastInput = Date.now();
      },
      { capture: true, signal },
    );
  document.addEventListener(
    'pause',
    (e) => {
      if (!active || target || e.target !== video || video.ended || !video.paused) return;
      const now = Date.now();
      if (el('bg').checked && now - loss < 2000 && now - lastInput > 450 && !blocked()) {
        resumeAt = now + 600;
        say('窗口切换后暂停，准备恢复…');
      } else stop('已暂停，点「开始连播」继续');
    },
    { capture: true, signal },
  );
  el('go').onclick = () => {
    if (active) return stop('已停止连播', true);
    const v = player();
    if (!v || !onVideo()) return say('未找到播放器，请等视频加载完成');
    if (!catalog().available.some((x) => String(x.id) === id())) return say('目录尚未就绪，请稍后重试');
    seen.clear();
    check.length = 0;
    played = 0;
    active = true;
    el('go').textContent = '停止连播';
    attach(v);
  };
  el('pip').onclick = async () => {
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await player().requestPictureInPicture();
    } catch {
      say('当前视频暂不支持画中画');
    }
  };
  el('mini').onclick = () => {
    const section = ui.querySelector('section');
    section.hidden = !section.hidden;
    el('mini').textContent = section.hidden ? '展开' : '收起';
  };
  function placePanel() {
    host.style.bottom = document.pictureInPictureElement ? 'auto' : '16px';
    host.style.top = document.pictureInPictureElement ? '86px' : 'auto';
  }
  document.addEventListener('enterpictureinpicture', placePanel, { capture: true, signal });
  document.addEventListener('leavepictureinpicture', placePanel, { capture: true, signal });
  const timer = setInterval(tick, 500);
  signal.addEventListener(
    'abort',
    () => {
      clearInterval(timer);
      stop('已离开本课程');
      host.remove();
    },
    { once: true },
  );
  placePanel();
  tick();
}
