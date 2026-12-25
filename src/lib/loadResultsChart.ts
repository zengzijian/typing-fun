export const loadResultsChart = () => import('@/components/ResultsChart')

/** 打字期间提前拉取图表分包，结束时直接可用；失败留给渲染时的错误边界处理 */
export function preloadResultsChart() {
  loadResultsChart().catch((err) => console.warn('Chart preload failed', err))
}
