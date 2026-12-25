import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  /** 值变化时清除错误，例如切换路由后重新渲染 */
  resetKey?: string
  fallback: ReactNode
  children: ReactNode
}

/** 兜住懒加载分包失败（例如新版本发布后旧分包已被删除） */
export class ErrorBoundary extends Component<Props, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  componentDidUpdate(prev: Props) {
    if (this.state.hasError && prev.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}
