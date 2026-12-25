export const loadResultsChart = () => import('@/components/ResultsChart')
export const loadSpeedChart = () => import('@/components/results/SpeedChart')

/** 打字期间提前拉取图表分包，结束时直接可用；失败留给渲染时的错误边界处理 */
export function preloadResultsChart() {
  Promise.all([loadResultsChart(), loadSpeedChart()]).catch((err) => console.warn('Chart preload failed', err))
}
