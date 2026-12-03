import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as Tooltip from '@radix-ui/react-tooltip'
import { ErrorBoundary } from './ErrorBoundary'
import { PersistenceGate } from './PersistenceGate'
const DesktopExperience = lazy(() => import('./DesktopExperience'))
const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
})
export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <Tooltip.Provider delayDuration={450}>
          <PersistenceGate>
            <BrowserRouter basename={import.meta.env.BASE_URL}>
              <Suspense
                fallback={
                  <div className="boot-screen">
                    <span className="boot-mark">P.</span>
                    <span className="spinner" />
                  </div>
                }
              >
                <Routes>
                  <Route path="/" element={<DesktopExperience />} />
                  <Route path="/desktop" element={<Navigate to="/" replace />} />
                  <Route path="/app/:appId" element={<DesktopExperience />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </PersistenceGate>
        </Tooltip.Provider>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
