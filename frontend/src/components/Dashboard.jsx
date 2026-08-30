import React, { useEffect, useState } from 'react'
import { Shield, AlertTriangle, CheckCircle, XCircle, Clock, FileText } from 'lucide-react'

const API_URL = '/api'

function Dashboard() {
  const [stats, setStats] = useState(null)
  const [recent, setRecent] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let isMounted = true

    const fetchDashboardData = async () => {
      try {
        setLoading(true)
        setError(null)

        const [statsResponse, recentResponse] = await Promise.all([
          fetch(`${API_URL}/stats`),
          fetch(`${API_URL}/recent`),
        ])

        if (!statsResponse.ok || !recentResponse.ok) {
          throw new Error('Failed to load dashboard data')
        }

        const statsData = await statsResponse.json()
        const recentData = await recentResponse.json()

        if (!isMounted) return

        setStats(statsData)
        setRecent(recentData)
      } catch (err) {
        if (!isMounted) return
        setError('Unable to load dashboard data right now. Please try again later.')
        setStats(null)
        setRecent([])
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchDashboardData()

    return () => {
      isMounted = false
    }
  }, [])

  const statCards = stats ? [
    { label: 'Total Screened', value: stats.total_screened, icon: <FileText size={24} />, color: '#1a237e', bg: '#e8eaf6' },
    { label: 'Clear', value: stats.clear, icon: <CheckCircle size={24} />, color: '#2e7d32', bg: '#e8f5e9' },
    { label: 'Suspicious', value: stats.suspicious, icon: <AlertTriangle size={24} />, color: '#e65100', bg: '#fff8e1' },
    { label: 'Forged', value: stats.forged, icon: <XCircle size={24} />, color: '#c62828', bg: '#ffebee' },
  ] : []

  const loadingCardValue = '—'

  return (
    <div>
      <h2 style={{ fontSize: 22, marginBottom: 24, color: '#1a237e' }}>
        <Shield size={24} style={{ display: 'inline', marginRight: 8, verticalAlign: 'middle' }} />
        Screening Dashboard
      </h2>

      {error && (
        <div style={{
          background: '#ffebee',
          color: '#c62828',
          border: '1px solid #ef9a9a',
          borderRadius: 10,
          padding: '12px 16px',
          marginBottom: 20,
          fontSize: 13
        }}>
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginBottom: 32 }}>
        {(loading ? [
          { label: 'Total Screened', color: '#1a237e', bg: '#e8eaf6', icon: <FileText size={24} /> },
          { label: 'Clear', color: '#2e7d32', bg: '#e8f5e9', icon: <CheckCircle size={24} /> },
          { label: 'Suspicious', color: '#e65100', bg: '#fff8e1', icon: <AlertTriangle size={24} /> },
          { label: 'Forged', color: '#c62828', bg: '#ffebee', icon: <XCircle size={24} /> },
        ] : statCards).map(card => (
          <div key={card.label} style={{
            background: card.bg,
            borderRadius: 12,
            padding: 24,
            textAlign: 'center',
            border: `2px solid ${card.color}`,
            transition: 'transform 0.2s',
            cursor: 'default'
          }}>
            <div style={{ color: card.color, marginBottom: 8 }}>{card.icon}</div>
            <h3 style={{ fontSize: 32, fontWeight: 'bold', color: card.color, marginBottom: 4 }}>{loading ? loadingCardValue : card.value}</h3>
            <p style={{ fontSize: 13, color: '#555', fontWeight: 500 }}>{card.label}</p>
          </div>
        ))}
      </div>

      {/* Today's Stats */}
      {stats?.today && (
        <div style={{
          background: 'white',
          borderRadius: 12,
          padding: 24,
          marginBottom: 32,
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
          <h3 style={{ fontSize: 16, fontWeight: 600, color: '#1a237e', marginBottom: 16 }}>
            <Clock size={18} style={{ display: 'inline', marginRight: 8, verticalAlign: 'middle' }} />
            Today's Activity
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
            {[
              { label: 'Screened Today', value: stats.today.total, color: '#1a237e' },
              { label: 'Clear', value: stats.today.clear, color: '#2e7d32' },
              { label: 'Suspicious', value: stats.today.suspicious, color: '#e65100' },
              { label: 'Forged', value: stats.today.forged, color: '#c62828' },
            ].map(item => (
              <div key={item.label} style={{ textAlign: 'center', padding: '12px', borderRadius: 8, background: '#f5f5f5' }}>
                <p style={{ fontSize: 24, fontWeight: 'bold', color: item.color }}>{item.value}</p>
                <p style={{ fontSize: 12, color: '#666' }}>{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Screenings Table */}
      <div style={{
        background: 'white',
        borderRadius: 12,
        padding: 24,
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ fontSize: 16, fontWeight: 600, color: '#1a237e', marginBottom: 16 }}>
          <FileText size={18} style={{ display: 'inline', marginRight: 8, verticalAlign: 'middle' }} />
          Recent Screenings
        </h3>

        {loading ? (
          <div style={{ fontSize: 14, color: '#666', padding: '12px 0' }}>Loading recent screenings...</div>
        ) : recent.length === 0 ? (
          <div style={{ fontSize: 14, color: '#666', padding: '12px 0' }}>No recent screenings available.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e0e0e0' }}>
                {['Time', 'Document', 'Type', 'Risk Score', 'Level', 'Action'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '12px 8px', fontSize: 12, color: '#888', fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recent.map((row, i) => {
                const levelColors = { GREEN: '#2e7d32', YELLOW: '#e65100', RED: '#c62828' }
                return (
                  <tr key={i} style={{ borderBottom: '1px solid #f0f0f0' }}>
                    <td style={{ padding: '12px 8px', fontSize: 13, color: '#555' }}>{row.time}</td>
                    <td style={{ padding: '12px 8px', fontSize: 13, fontWeight: 500, color: '#333' }}>{row.document}</td>
                    <td style={{ padding: '12px 8px' }}>
                      <span style={{
                        fontSize: 11,
                        padding: '4px 10px',
                        borderRadius: 12,
                        background: '#e8eaf6',
                        color: '#1a237e',
                        fontWeight: 500
                      }}>{row.type}</span>
                    </td>
                    <td style={{ padding: '12px 8px', fontSize: 13, fontWeight: 600 }}>{row.risk}/100</td>
                    <td style={{ padding: '12px 8px' }}>
                      <span style={{
                        fontSize: 11,
                        padding: '4px 12px',
                        borderRadius: 12,
                        background: levelColors[row.level] + '20',
                        color: levelColors[row.level],
                        fontWeight: 600
                      }}>{row.level}</span>
                    </td>
                    <td style={{ padding: '12px 8px', fontSize: 13, color: '#555' }}>{row.action}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* System Status */}
      <div style={{
        background: '#e8f5e9',
        borderRadius: 12,
        padding: 20,
        marginTop: 24,
        display: 'flex',
        alignItems: 'center',
        gap: 16
      }}>
        <div style={{
          width: 12, height: 12, borderRadius: '50%',
          background: '#4caf50',
          boxShadow: '0 0 0 4px rgba(76,175,80,0.3)'
        }} />
        <div>
          <p style={{ fontSize: 14, fontWeight: 600, color: '#2e7d32', margin: 0 }}>System Operational</p>
          <p style={{ fontSize: 12, color: '#555', margin: '4px 0 0 0' }}>
            All modules (OCR, Validation, Tamper Detection, Face Verification) are active.
          </p>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
