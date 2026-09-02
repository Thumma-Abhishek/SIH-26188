import React, { useEffect, useState } from 'react'
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  FileText,
} from 'lucide-react'
import {
  palette,
  surface,
  neutralPillStyle,
  semanticPillStyle,
  levelToBucket,
} from '../styles'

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

  const statCards = stats
    ? [
        {
          label: 'Total Screened',
          value: stats.total_screened,
          icon: <FileText size={20} aria-hidden="true" />,
          kind: 'neutral',
        },
        {
          label: 'Clear',
          value: stats.clear,
          icon: <CheckCircle size={20} aria-hidden="true" />,
          kind: 'pass',
        },
        {
          label: 'Suspicious',
          value: stats.suspicious,
          icon: <AlertTriangle size={20} aria-hidden="true" />,
          kind: 'warn',
        },
        {
          label: 'Forged',
          value: stats.forged,
          icon: <XCircle size={20} aria-hidden="true" />,
          kind: 'fail',
        },
      ]
    : []

  const loadingCardValue = '—'

  return (
    <div>
      <header
        style={{
          background: palette.white,
          border: `1px solid ${palette.border}`,
          borderLeft: `4px solid ${palette.accent}`,
          borderRadius: 4,
          padding: '20px 24px',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <Shield size={22} color={palette.navy} aria-hidden="true" />
        <h2
          style={{
            fontSize: 20,
            margin: 0,
            color: palette.navy,
            fontWeight: 700,
            letterSpacing: '0.01em',
            flex: 1,
            minWidth: 200,
          }}
        >
          Screening Dashboard
        </h2>
        <span style={neutralPillStyle()}>Operational view</span>
      </header>

      {error && (
        <div
          role="alert"
          style={{
            background: semanticPillStyle('FAIL').background,
            color: semanticPillStyle('FAIL').color,
            border: `1px solid ${semanticPillStyle('FAIL').border}`,
            borderRadius: 4,
            padding: '10px 14px',
            marginBottom: 16,
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}
      >
        {(loading
          ? [
              { label: 'Total Screened', kind: 'neutral', icon: <FileText size={20} aria-hidden="true" /> },
              { label: 'Clear', kind: 'pass', icon: <CheckCircle size={20} aria-hidden="true" /> },
              { label: 'Suspicious', kind: 'warn', icon: <AlertTriangle size={20} aria-hidden="true" /> },
              { label: 'Forged', kind: 'fail', icon: <XCircle size={20} aria-hidden="true" /> },
            ]
          : statCards
        ).map(card => (
          <StatCard
            key={card.label}
            label={card.label}
            value={loading ? loadingCardValue : card.value}
            icon={card.icon}
            kind={card.kind}
          />
        ))}
      </div>

      {/* Today's Stats */}
      {stats?.today && (
        <section style={{ ...surface.card, marginBottom: 24 }} aria-labelledby="today-title">
          <h3 id="today-title" style={surface.panelTitle}>
            <Clock size={16} aria-hidden="true" /> Today's activity
          </h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: 12,
            }}
          >
            <TodayStat label="Screened today" value={stats.today.total} kind="neutral" />
            <TodayStat label="Clear" value={stats.today.clear} kind="pass" />
            <TodayStat label="Suspicious" value={stats.today.suspicious} kind="warn" />
            <TodayStat label="Forged" value={stats.today.forged} kind="fail" />
          </div>
        </section>
      )}

      {/* Recent Screenings Table */}
      <section style={surface.card} aria-labelledby="recent-title">
        <h3 id="recent-title" style={surface.panelTitle}>
          <FileText size={16} aria-hidden="true" /> Recent screenings
        </h3>

        {loading ? (
          <div style={{ fontSize: 13, color: palette.slate500, padding: '8px 0' }}>
            Loading recent screenings…
          </div>
        ) : recent.length === 0 ? (
          <div style={{ fontSize: 13, color: palette.slate500, padding: '8px 0' }}>
            No recent screenings available.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
              <thead>
                <tr style={{ borderBottom: `2px solid ${palette.slate200}` }}>
                  {['Time', 'Document', 'Type', 'Risk Score', 'Level', 'Action'].map(h => (
                    <th
                      key={h}
                      style={{
                        textAlign: 'left',
                        padding: '10px 8px',
                        fontSize: 11,
                        color: palette.slate500,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recent.map((row, i) => {
                  const bucket = levelToBucket(row.level)
                  return (
                    <tr key={i} style={{ borderBottom: `1px solid ${palette.slate100}` }}>
                      <td style={{ padding: '10px 8px', fontSize: 13, color: palette.slate700 }}>
                        {row.time}
                      </td>
                      <td style={{ padding: '10px 8px', fontSize: 13, fontWeight: 600, color: palette.slate900 }}>
                        {row.document}
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <span style={neutralPillStyle()}>{row.type}</span>
                      </td>
                      <td style={{ padding: '10px 8px', fontSize: 13, fontWeight: 600 }}>
                        {row.risk}/100
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <RiskCell bucket={bucket} />
                      </td>
                      <td style={{ padding: '10px 8px', fontSize: 13, color: palette.slate700 }}>
                        {row.action}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* System status — neutral */}
      <section
        style={{
          ...surface.card,
          marginTop: 24,
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}
        aria-labelledby="system-title"
      >
        <span style={neutralPillStyle()} aria-label="System status">
          SYSTEM ONLINE
        </span>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h3
            id="system-title"
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: palette.slate900,
              margin: '0 0 4px',
            }}
          >
            All modules active
          </h3>
          <p style={{ fontSize: 13, color: palette.slate500, margin: 0, lineHeight: 1.5 }}>
            OCR, validation, tamper detection, and face verification services are responding to the SSB review workstation.
          </p>
        </div>
      </section>
    </div>
  )
}

function StatCard({ label, value, icon, kind }) {
  const accent =
    kind === 'pass'
      ? semantic.pass
      : kind === 'warn'
      ? semantic.warn
      : kind === 'fail'
      ? semantic.fail
      : palette.navy
  return (
    <div
      style={{
        background: palette.white,
        border: `1px solid ${palette.border}`,
        borderTop: `3px solid ${accent}`,
        borderRadius: 4,
        padding: 18,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: accent, marginBottom: 8 }}>
        {icon}
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: palette.slate500,
          }}
        >
          {label}
        </span>
      </div>
      <p
        style={{
          fontSize: 28,
          fontWeight: 700,
          color: palette.slate900,
          margin: 0,
          lineHeight: 1.1,
        }}
      >
        {value}
      </p>
    </div>
  )
}

function TodayStat({ label, value, kind }) {
  const accent =
    kind === 'pass'
      ? semantic.pass
      : kind === 'warn'
      ? semantic.warn
      : kind === 'fail'
      ? semantic.fail
      : palette.navy
  return (
    <div
      style={{
        textAlign: 'left',
        padding: 12,
        borderRadius: 4,
        background: palette.slate50,
        border: `1px solid ${palette.slate200}`,
        borderLeft: `3px solid ${accent}`,
      }}
    >
      <p
        style={{
          fontSize: 22,
          fontWeight: 700,
          color: accent,
          margin: 0,
          lineHeight: 1.1,
        }}
      >
        {value}
      </p>
      <p style={{ fontSize: 12, color: palette.slate500, margin: '4px 0 0' }}>{label}</p>
    </div>
  )
}

function RiskCell({ bucket }) {
  const label =
    bucket === 'LOW' ? '✓ LOW' : bucket === 'MEDIUM' ? '⚠ MEDIUM' : '✕ HIGH'
  const pillStyle =
    bucket === 'LOW'
      ? semanticPillStyle('PASS')
      : bucket === 'MEDIUM'
      ? semanticPillStyle('WARN')
      : semanticPillStyle('FAIL')
  return <span style={pillStyle}>{label}</span>
}

export default Dashboard