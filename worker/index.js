// 只在请求没匹配到静态文件、又不是浏览器打开页面时才会执行。
// 缺失的文件必须返回 404：否则会回退成 index.html，还套上 /assets/* 的一年缓存，
// 更新后仍开着旧页面的人就会把错误内容存下来。
export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (/\.\w+$/.test(pathname)) return new Response('Not found', { status: 404 })
    return env.ASSETS.fetch(request)
  },
}
