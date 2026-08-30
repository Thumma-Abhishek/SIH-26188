import React, { useState } from 'react'
import UploadScreen from './components/Upload'
import ResultsScreen from './components/Results'
import Dashboard from './components/Dashboard'

function App() {
  const [screen, setScreen] = useState('upload') // upload | results | dashboard
  const [result, setResult] = useState(null)

  const handleResult = (data) => {
    setResult(data)
    setScreen('results')
  }

  return (
    <div style={{ minHeight: '100vh' }}>
      <nav style={{
        background: '#1a237e',
        color: 'white',
        padding: '16px 32px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 36, height: 36, background: '#ff9800',
            borderRadius: 6, display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontWeight: 'bold', fontSize: 18
          }}>S</div>
          <div>
            <h1 style={{ fontSize: 18, margin: 0 }}>SIH26188</h1>
            <p style={{ fontSize: 11, opacity: 0.8, margin: 0 }}>SSB Document Verification System</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 16 }}>
          <button onClick={() => setScreen('upload')} style={navBtn(screen === 'upload')}>Verify</button>
          <button onClick={() => setScreen('dashboard')} style={navBtn(screen === 'dashboard')}>Dashboard</button>
        </div>
      </nav>

      <main style={{ padding: 24, maxWidth: 1200, margin: '0 auto' }}>
        {screen === 'upload' && <UploadScreen onResult={handleResult} />}
        {screen === 'results' && <ResultsScreen result={result} onBack={() => setScreen('upload')} />}
        {screen === 'dashboard' && <Dashboard />}
      </main>
    </div>
  )
}

function navBtn(active) {
  return {
    background: active ? '#ff9800' : 'transparent',
    color: 'white',
    border: '1px solid ' + (active ? '#ff9800' : 'rgba(255,255,255,0.3)'),
    padding: '8px 20px',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 500,
    transition: 'all 0.2s'
  }
}

export default App
