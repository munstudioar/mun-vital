import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes, Navigate } from 'react-router-dom'
import { SessionProvider, useSession } from './lib/session'
import { ToastProvider } from './components/Toast'
import { isConfigured } from './lib/supabase'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import Login, { SetupNeeded } from './pages/Login'
import Dashboard from './pages/Dashboard'

const Exercises = lazy(() => import('./pages/Exercises'))
const Fasting = lazy(() => import('./pages/Fasting'))
const Hydration = lazy(() => import('./pages/Hydration'))
const Meals = lazy(() => import('./pages/Meals'))
const Sleep = lazy(() => import('./pages/Sleep'))
const Progress = lazy(() => import('./pages/Progress'))
const SettingsPage = lazy(() => import('./pages/Settings'))

function Gate() {
  const { session, ready } = useSession()
  if (!ready) return <div className="grid min-h-dvh place-items-center"><Loading /></div>
  if (!session) return <Login />
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="ejercicios" element={<Exercises />} />
          <Route path="ayuno" element={<Fasting />} />
          <Route path="hidratacion" element={<Hydration />} />
          <Route path="alimentacion" element={<Meals />} />
          <Route path="sueno" element={<Sleep />} />
          <Route path="evolucion" element={<Progress />} />
          <Route path="configuracion" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

export default function App() {
  if (!isConfigured) return <SetupNeeded />
  return (
    <ToastProvider>
      <SessionProvider>
        <HashRouter><Gate /></HashRouter>
      </SessionProvider>
    </ToastProvider>
  )
}
