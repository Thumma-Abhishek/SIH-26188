import React, { useState } from 'react'
import UploadScreen from './components/Upload'
import ResultsScreen from './components/Results'
import Dashboard from './components/Dashboard'
import { palette } from './styles'
import { Shield } from 'lucide-react'

function App() {
  const [screen, setScreen] = useState('upload')
  const [result, setResult] = useState(null)

  const handleResult = (data) => {
    setResult(data)
    setScreen('results')
  }

  return (
    <div style={{ minHeight: '100vh', background: palette.bg, color: palette.slate900 }}>
      <header
        role="banner"
        style={{
          background: palette.navy,
          color: palette.white,
          padding: '14px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: `3px solid ${palette.accent}`,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            aria-hidden="true"
            style={{
              width: 36,
              height: 36,
              background: palette.white,
              border: `1px solid ${palette.navy700}`,
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: palette.navy,
            }}
          >
            <Shield size={20} />
          </div>
          <div>
            <h1 style={{ fontSize: 17, margin: 0, fontWeight: 600, letterSpacing: '0.01em' }}>
              SSB Document Verifier
            </h1>
            <p style={{ fontSize: 12, opacity: 0.8, margin: 0, color: palette.slate200 }}>
              Smart India Hackathon &middot; MHA/SSB &middot; Problem Statement 26188
            </p>
          </div>
        </div>

        <nav aria-label="Primary" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <NavLink active={screen === 'upload'} onClick={() => setScreen('upload')}>
            Verify
          </NavLink>
          <NavLink
            active={screen === 'results' && !!result}
            onClick={() => result && setScreen('results')}
            disabled={!result}
          >
            Current Result
          </NavLink>
          <NavLink active={screen === 'dashboard'} onClick={() => setScreen('dashboard')}>
            Dashboard
          </NavLink>
        </nav>
      </header>

      <main
        role="main"
        style={{
          padding: 24,
          maxWidth: 1200,
          margin: '0 auto',
        }}
      >
        {screen === 'upload' && <UploadScreen onResult={handleResult} />}
        {screen === 'results' && (
          <ResultsScreen result={result} onBack={() => setScreen('upload')} />
        )}
        {screen === 'dashboard' && <Dashboard />}
      </main>

      <footer
        role="contentinfo"
        style={{
          padding: '16px 24px',
          color: palette.slate500,
          fontSize: 12,
          textAlign: 'center',
          borderTop: `1px solid ${palette.slate200}`,
          background: palette.white,
        }}
      >
        For official SSB reviewer use. Results are advisory and require human review.
      </footer>
    </div>
  )
}

function NavLink({ active, onClick, disabled, children }) {
  const base = {
    background: active ? palette.white : 'transparent',
    color: active ? palette.navy : palette.white,
    border: `1px solid ${active ? palette.white : 'rgba(255,255,255,0.4)'}`,
    padding: '8px 16px',
    borderRadius: 4,
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontSize: 14,
    fontWeight: 600,
    letterSpacing: '0.02em',
    opacity: disabled ? 0.45 : 1,
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={active ? 'page' : undefined}
      style={base}
    >
      {children}
    </button>
  )
}

export default App