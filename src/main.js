import { getRoute } from './routes.js';
import { mountTree } from './zhihuishu.js';
import { mountRain } from './yuketang.js';

if (window === window.top && getRoute(location)) {
  const slot = Symbol.for('course-pip.session');
  const previous = window[slot];
  if (previous?.version === __VERSION__) {
    previous.refresh();
  } else {
    previous?.dispose?.();
    let current = null,
      controller;
    function refresh(reopen = true) {
      const route = getRoute(location);
      const key = route && route.platform + '|' + route.id;
      const panel = document.getElementById('course-pip-panel');
      if (key === current && (!key || panel)) {
        if (reopen && panel?.shadowRoot) {
          panel.shadowRoot.querySelector('section').hidden = false;
          panel.shadowRoot.getElementById('mini').textContent = '收起';
        }
        return;
      }
      controller?.abort();
      current = key;
      if (!route) return;
      controller = new AbortController();
      const mount = route.platform === 'tree' ? mountTree : mountRain;
      mount(route.id, controller.signal);
    }
    const timer = setInterval(() => refresh(false), 700);
    window[slot] = {
      version: __VERSION__,
      refresh,
      dispose() {
        clearInterval(timer);
        controller?.abort();
      },
    };
    refresh();
  }
}
