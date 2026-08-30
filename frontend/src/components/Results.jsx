import React from 'react'
import { ArrowLeft, CheckCircle, XCircle, AlertTriangle, Shield, FileDown, User } from 'lucide-react'

function ResultsScreen({ result, onBack }) {
  if (!result) return null

  const level = result.risk_level
  const colors = {
    GREEN: { bg: '#e8f5e9', border: '#4caf50', text: '#2e7d32', icon: <CheckCircle size={32} /> },
    YELLOW: { bg: '#fff8e1', border: '#ff9800', text: '#e65100', icon: <AlertTriangle size={32} /> },
    RED: { bg: '#ffebee', border: '#e53935', text: '#c62828', icon: <XCircle size={32} /> },
  }
  const c = colors[level] || colors.YELLOW

  const breakdown = result.risk_breakdown || {}
  const validationPenalty = Number(breakdown.validation_penalty || 0)
  const tamperingPenalty = Number(breakdown.tampering_penalty || 0)
  const facePenalty = Number(breakdown.face_penalty || 0)
  const totalBreakdown = validationPenalty + tamperingPenalty + facePenalty

  const riskSegments = [
    { label: 'Validation', value: validationPenalty, color: '#1a237e' },
    { label: 'Tampering', value: tamperingPenalty, color: '#ff9800' },
    { label: 'Face', value: facePenalty, color: '#e53935' },
  ].filter(segment => segment.value > 0)

  const downloadReport = () => {
    if (result.report_url) {
      window.open(result.report_url, '_blank', 'noopener,noreferrer')
    }
  }

  const faceStatus = result.face_verification?.status
  const faceIsError = faceStatus === 'error'
  const faceIsMatch = result.face_verification?.match === true

  return (
    <div>
      {/* Back button */}
      <button
        onClick={onBack}
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          background: 'none', border: 'none', color: '#1a237e',
          cursor: 'pointer', fontSize: 14, marginBottom: 20
        }}
      >
        <ArrowLeft size={18} /> Back to Upload
      </button>

      {/* Risk Banner */}
      <div style={{
        background: c.bg,
        border: `3px solid ${c.border}`,
        borderRadius: 16,
        padding: '28px 32px',
        marginBottom: 24,
        display: 'flex',
        alignItems: 'center',
        gap: 20
      }}>
        <div style={{ color: c.text }}>{c.icon}</div>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontSize: 24, color: c.text, marginBottom: 4 }}>
            RISK LEVEL: {level}
          </h2>
          <p style={{ fontSize: 14, color: '#555' }}>
            Score: <strong>{result.risk_score}/100</strong> — {result.risk_action}
          </p>
        </div>
        <div style={{
          width: 80, height: 80, borderRadius: '50%',
          border: `4px solid ${c.border}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'white'
        }}>
          <span style={{ fontSize: 22, fontWeight: 'bold', color: c.text }}>{result.risk_score}</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {/* Extracted Data */}
        <div style={cardStyle}>
          <h3 style={sectionTitle}><FileDown size={18} /> Extracted Data</h3>
          <div style={{ display: 'grid', gap: 10 }}>
            {Object.entries(result.extracted_data || {}).map(([key, val]) => {
              if (!val || key === 'document_type') return null
              return (
                <div key={key} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #eee' }}>
                  <span style={{ fontSize: 13, color: '#666', textTransform: 'capitalize' }}>{key.replace(/_/g, ' ')}</span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#333' }}>{val}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Validation Results */}
        <div style={cardStyle}>
          <h3 style={sectionTitle}><Shield size={18} /> Validation Results</h3>
          <div style={{ display: 'grid', gap: 10 }}>
            {[
              { label: 'Format Valid', pass: result.validation?.valid_format },
              { label: 'Dates Valid', pass: result.validation?.valid_dates },
              { label: 'District/Constituency Valid', pass: result.validation?.valid_district },
            ].map(item => (
              <div key={item.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, background: item.pass ? '#e8f5e9' : '#ffebee' }}>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{item.label}</span>
                <span style={{ fontSize: 13, fontWeight: 'bold', color: item.pass ? '#2e7d32' : '#c62828' }}>
                  {item.pass ? '✅ PASS' : '❌ FAIL'}
                </span>
              </div>
            ))}
          </div>

          {/* Errors */}
          {result.validation?.errors?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: '#c62828', marginBottom: 8 }}>ERRORS:</p>
              {result.validation.errors.map((err, i) => (
                <div key={i} style={{ background: '#ffebee', padding: '8px 12px', borderRadius: 6, marginBottom: 6, fontSize: 12, color: '#c62828' }}>
                  <AlertTriangle size={12} style={{ marginRight: 6, display: 'inline' }} /> {err}
                </div>
              ))}
            </div>
          )}

          {/* Warnings */}
          {result.validation?.warnings?.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: '#e65100', marginBottom: 8 }}>WARNINGS:</p>
              {result.validation.warnings.map((warn, i) => (
                <div key={i} style={{ background: '#fff8e1', padding: '8px 12px', borderRadius: 6, marginBottom: 6, fontSize: 12, color: '#e65100' }}>
                  ⚡ {warn}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tampering Analysis */}
        <div style={cardStyle}>
          <h3 style={sectionTitle}><AlertTriangle size={18} /> Tampering Analysis</h3>
          <div style={{ display: 'grid', gap: 10 }}>
            {[
              { label: 'ELA Manipulation', detected: result.tampering?.ela_detected, detail: `Ratio: ${result.tampering?.ela_ratio}` },
              { label: 'Metadata Edited', detected: result.tampering?.metadata_edited, detail: result.tampering?.metadata_software },
              { label: 'Photo Inconsistency', detected: result.tampering?.photo_inconsistent, detail: `Diff: ${result.tampering?.photo_noise_diff}` },
            ].map(item => (
              <div key={item.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, background: item.detected ? '#ffebee' : '#e8f5e9' }}>
                <div>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{item.label}</span>
                  {item.detail && <span style={{ fontSize: 11, color: '#888', display: 'block', marginTop: 2 }}>{item.detail}</span>}
                </div>
                <span style={{ fontSize: 13, fontWeight: 'bold', color: item.detected ? '#c62828' : '#2e7d32' }}>
                  {item.detected ? '⚠ DETECTED' : '✅ CLEAN'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Face Verification */}
        <div style={cardStyle}>
          <h3 style={sectionTitle}><User size={18} /> Face Verification</h3>
          {result.face_verification ? (
            <div>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '14px 16px', borderRadius: 10,
                background: faceIsMatch ? '#e8f5e9' : faceIsError ? '#fff8e1' : '#ffebee',
                marginBottom: 16
              }}>
                <span style={{ fontSize: 15, fontWeight: 600 }}>Match Result</span>
                <span style={{ fontSize: 16, fontWeight: 'bold', color: faceIsMatch ? '#2e7d32' : faceIsError ? '#e65100' : '#c62828' }}>
                  {faceIsMatch ? '✅ MATCH' : faceIsError ? '⚠ UNAVAILABLE' : '❌ MISMATCH'}
                </span>
              </div>
              <div style={{ display: 'grid', gap: 8 }}>
                <DataRow label="Confidence" value={`${(result.face_verification.confidence * 100).toFixed(1)}%`} />
                <DataRow label="Distance" value={result.face_verification.distance} />
                <DataRow label="Threshold" value={result.face_verification.threshold} />
                <DataRow label="Model" value={result.face_verification.model} />
              </div>
            </div>
          ) : (
            <p style={{ fontSize: 13, color: '#888', textAlign: 'center', padding: '20px 0' }}>
              No selfie provided. Upload a selfie to enable face verification.
            </p>
          )}
        </div>
      </div>

      {/* Risk Breakdown & Report */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginTop: 24 }}>
        <div style={cardStyle}>
          <h3 style={sectionTitle}>Risk Score Breakdown</h3>

          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 12, color: '#555' }}>
              <span>Total risk contribution</span>
              <strong>{totalBreakdown} pts</strong>
            </div>

            <div style={{ display: 'flex', height: 18, borderRadius: 999, overflow: 'hidden', border: '1px solid #e0e0e0', background: '#f5f5f5' }}>
              {riskSegments.length > 0 ? (
                riskSegments.map((segment) => (
                  <div
                    key={segment.label}
                    title={`${segment.label}: ${segment.value} pts`}
                    style={{
                      width: `${(segment.value / Math.max(totalBreakdown, 1)) * 100}%`,
                      background: segment.color,
                      minWidth: segment.value > 0 ? 8 : 0,
                    }}
                  />
                ))
              ) : (
                <div style={{ width: '100%', background: '#e8f5e9' }} />
              )}
            </div>

            <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
              {riskSegments.map((segment) => (
                <div key={segment.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#555' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: segment.color, display: 'inline-block' }} />
                    <span>{segment.label} penalty</span>
                  </div>
                  <strong>{segment.value} pts</strong>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <DataRow label="Validation Penalty" value={`${validationPenalty} pts`} />
            <DataRow label="Tampering Penalty" value={`${tamperingPenalty} pts`} />
            <DataRow label="Face Penalty" value={`${facePenalty} pts`} />
          </div>
          {result.risk_reasons?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: '#555', marginBottom: 8 }}>REASONS:</p>
              {result.risk_reasons.map((r, i) => (
                <div key={i} style={{ fontSize: 12, color: '#666', padding: '4px 0', borderBottom: '1px solid #f0f0f0' }}>
                  • {r}
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
          <FileDown size={48} style={{ color: '#1a237e', marginBottom: 16 }} />
          <h3 style={{ fontSize: 16, marginBottom: 8 }}>Download Report</h3>
          <p style={{ fontSize: 13, color: '#666', marginBottom: 20, maxWidth: 280 }}>
            Generate a PDF compliance report with all findings for enforcement records.
          </p>
          <button
            onClick={downloadReport}
            style={{
              padding: '12px 32px',
              background: '#1a237e',
              color: 'white',
              border: 'none',
              borderRadius: 8,
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            📄 Download PDF Report
          </button>
        </div>
      </div>
    </div>
  )
}

function DataRow({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f5f5f5' }}>
      <span style={{ fontSize: 13, color: '#666' }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: '#333' }}>{value}</span>
    </div>
  )
}

const cardStyle = {
  background: 'white',
  borderRadius: 12,
  padding: 24,
  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
}

const sectionTitle = {
  fontSize: 15,
  fontWeight: 600,
  color: '#1a237e',
  marginBottom: 16,
  display: 'flex',
  alignItems: 'center',
  gap: 8
}

export default ResultsScreen
