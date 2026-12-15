// Include the course in the route key so a single-page navigation cannot reuse its state.
export function getRoute(url) {
  if (url.protocol !== 'https:') return null;
  if (url.hostname === 'studyvideoh5.zhihuishu.com' && /^\/stuStudy\/?$/.test(url.pathname)) {
    const id = new URLSearchParams(url.search).get('recruitAndCourseId')?.trim();
    if (id) return { platform: 'tree', id };
  }
  if (/(^|\.)yuketang\.cn$/.test(url.hostname)) {
    const match = url.pathname.match(/^\/ai-workspace\/lms-graph\/\d+\//);
    if (match) return { platform: 'rain', id: match[0] };
  }
  return null;
}
