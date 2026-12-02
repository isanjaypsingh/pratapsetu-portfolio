import { Component, type ErrorInfo, type ReactNode } from 'react'
export class ErrorBoundary extends Component<
  { readonly children: ReactNode },
  { readonly hasError: boolean }
> {
  override state = { hasError: false }
  static getDerivedStateFromError(): { readonly hasError: boolean } {
    return { hasError: true }
  }
  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Desktop error', error, info.componentStack)
  }
  override render(): ReactNode {
    if (this.state.hasError)
      return (
        <div className="fatal-error">
          <h1>A fresh start?</h1>
          <p>Something interrupted your desktop. Your saved files and settings are still here.</p>
          <button className="primary-button" onClick={() => window.location.reload()}>
            Reload desktop
          </button>
        </div>
      )
    return this.props.children
  }
}
