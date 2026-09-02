import React from 'react'
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Shield,
  FileDown,
  User,
  FileText,
} from 'lucide-react'
import {
  palette,
  surface,
  button,
  neutralPillStyle,
  semanticPillStyle,
  classifyRisk,
  levelToBucket,
} from '../styles'

function ResultsScreen({ result, onBack }) {
  if (!result) return null

  const score = Number(result.risk_score) || 0
  const bucket = levelToBucket(result.risk_level)
  const colors = bucketStyle(bucket)

  const breakdown = result.risk_breakdown || {}
  const validationPenalty = Number(breakdown.validation_penalty || 0)
  const tamperingPenalty = Number(breakdown.tampering_penalty || 0)
  const facePenalty = Number(breakdown.face_penalty || 0)
  const totalBreakdown = validationPenalty + tamperingPenalty + facePenalty

  const riskSegments = [
    { label: 'Validation', value: validationPenalty, color: palette.navy },
    { label: 'Tampering', value: tamperingPenalty, color: palette.accent },
    { label: 'Face', value: facePenalty, color: palette.slate500 },
  ].filter(segment => segment.value > 0)

  const downloadReport = () => {
    if (result.report_url) {
      window.open(result.report_url, '_blank', 'noopener,noreferrer')
    }
  }

  const faceStatus = result.face_verification?.status
  const faceIsError = faceStatus === 'error'
  const faceIsMatch = result.face_verification?.match === true

  const verificationPass =
    result.validation?.valid_format &&
    result.validation?.valid_dates &&
    result.validation?.valid_district &&
    (result.tampering
      ? !result.tampering.ela_detected &&
        !result.tampering.metadata_edited &&
        !result.tampering.photo_inconsistent
      : true) &&
    (result.face_verification ? faceIsMatch : true)

  const allErrors = collectFindings(result)

  return (
    <div>
      <button
        onClick={onBack}
        style={{
          ...button.ghost,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          marginBottom: 16,
          color: palette.navy,
        }}
      >
        <ArrowLeft size={16} aria-hidden="true" /> Back to upload
      </button>

      {/* Hero: Verification Result + Risk Level */}
      <section
        aria-labelledby="result-hero-title"
        style={{
          background: palette.white,
          border: `1px solid ${palette.border}`,
          borderLeft: `4px solid ${colors.border}`,
          borderRadius: 4,
          padding: '24px 28px',
          marginBottom: 20,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            flexWrap: 'wrap',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: 56,
              height: 56,
              borderRadius: 4,
              background: colors.bg,
              border: `1px solid ${colors.border}`,
              color: colors.icon,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {verificationPass ? (
              <CheckCircle size={28} aria-hidden="true" />
            ) : (
              <XCircle size={28} aria-hidden="true" />
            )}
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <p
              style={{
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: palette.slate500,
                margin: 0,
              }}
            >
              Verification Result
            </p>
            <h2
              id="result-hero-title"
              style={{
                fontSize: 24,
                color: colors.text,
                margin: '4px 0 6px',
                fontWeight: 700,
              }}
            >
              {verificationPass ? 'PASS — Cleared' : 'FAIL — Manual review required'}
            </h2>
            <p style={{ fontSize: 14, color: palette.slate500, margin: 0 }}>
              {result.risk_action || 'See findings below for details.'}
            </p>
          </div>
          <div>
            <RiskPill bucket={bucket} score={score} />
          </div>
        </div>

        <RiskSeverityScale score={score} bucket={bucket} />
      </section>

      {/* Key findings / detected violations */}
      {allErrors.length > 0 && (
        <section style={{ ...surface.card, marginBottom: 20 }} aria-labelledby="findings-title">
          <h3 id="findings-title" style={surface.panelTitle}>
            <AlertTriangle size={16} aria-hidden="true" /> Key findings
          </h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            {allErrors.map((item, i) => (
              <li
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: '10px 12px',
                  background: palette.slate50,
                  border: `1px solid ${palette.slate200}`,
                  borderLeft: `3px solid ${palette.accent}`,
                  borderRadius: 4,
                  fontSize: 13,
                  color: palette.slate700,
                }}
              >
                <AlertTriangle size={16} color={palette.accent} style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Extracted fields + Validation + Tampering + Face */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 20,
        }}
      >
        <section style={surface.card} aria-labelledby="extracted-title">
          <h3 id="extracted-title" style={surface.panelTitle}>
            <FileText size={16} aria-hidden="true" /> Extracted document fields
          </h3>
          <div style={{ display: 'grid', gap: 4 }}>
            {Object.entries(result.extracted_data || {}).map(([key, val]) => {
              if (!val || key === 'document_type') return null
              return (
                <div
                  key={key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '8px 0',
                    borderBottom: `1px solid ${palette.slate100}`,
                    gap: 12,
                  }}
                >
                  <span style={{ fontSize: 13, color: palette.slate500, textTransform: 'capitalize' }}>
                    {key.replace(/_/g, ' ')}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: palette.slate900, textAlign: 'right' }}>
                    {val}
                  </span>
                </div>
              )
            })}
          </div>
        </section>

        <section style={surface.card} aria-labelledby="validation-title">
          <h3 id="validation-title" style={surface.panelTitle}>
            <Shield size={16} aria-hidden="true" /> Validation checks
          </h3>
          <div style={{ display: 'grid', gap: 8 }}>
            {[
              { label: 'Format valid', pass: result.validation?.valid_format },
              { label: 'Dates valid', pass: result.validation?.valid_dates },
              {
                label: 'District / constituency valid',
                pass: result.validation?.valid_district,
              },
            ].map(item => (
              <StatusRow key={item.label} pass={item.pass} label={item.label} />
            ))}
          </div>

          {result.validation?.errors?.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: palette.fail, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Errors
              </p>
              {result.validation.errors.map((err, i) => (
                <div
                  key={i}
                  style={{
                    background: semanticPillStyle('FAIL').background,
                    border: `1px solid ${semanticPillStyle('FAIL').border}`,
                    padding: '8px 10px',
                    borderRadius: 4,
                    marginBottom: 6,
                    fontSize: 12,
                    color: semanticPillStyle('FAIL').color,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                  }}
                >
                  <XCircle size={14} style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
                  <span>{err}</span>
                </div>
              ))}
            </div>
          )}

          {result.validation?.warnings?.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: palette.warn, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Warnings
              </p>
              {result.validation.warnings.map((warn, i) => (
                <div
                  key={i}
                  style={{
                    background: semanticPillStyle('WARN').background,
                    border: `1px solid ${semanticPillStyle('WARN').border}`,
                    padding: '8px 10px',
                    borderRadius: 4,
                    marginBottom: 6,
                    fontSize: 12,
                    color: semanticPillStyle('WARN').color,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                  }}
                >
                  <AlertTriangle size={14} style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
                  <span>{warn}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={surface.card} aria-labelledby="tamper-title">
          <h3 id="tamper-title" style={surface.panelTitle}>
            <AlertTriangle size={16} aria-hidden="true" /> Tampering analysis
          </h3>
          <div style={{ display: 'grid', gap: 8 }}>
            {[
              {
                label: 'ELA manipulation',
                detected: result.tampering?.ela_detected,
                detail: `Ratio: ${result.tampering?.ela_ratio}`,
              },
              {
                label: 'Metadata edited',
                detected: result.tampering?.metadata_edited,
                detail: result.tampering?.metadata_software,
              },
              {
                label: 'Photo inconsistency',
                detected: result.tampering?.photo_inconsistent,
                detail: `Noise diff: ${result.tampering?.photo_noise_diff}`,
              },
            ].map(item => (
              <StatusRow
                key={item.label}
                pass={!item.detected}
                label={item.label}
                detail={item.detail}
              />
            ))}
          </div>
        </section>

        <section style={surface.card} aria-labelledby="face-title">
          <h3 id="face-title" style={surface.panelTitle}>
            <User size={16} aria-hidden="true" /> Face verification
          </h3>
          {result.face_verification ? (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: 4,
                  border: `1px solid ${faceIsMatch ? semanticPillStyle('PASS').border : faceIsError ? semanticPillStyle('WARN').border : semanticPillStyle('FAIL').border}`,
                  background: faceIsMatch ? semanticPillStyle('PASS').background : faceIsError ? semanticPillStyle('WARN').background : semanticPillStyle('FAIL').background,
                  marginBottom: 14,
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 600, color: palette.slate900 }}>
                  Match result
                </span>
                <span
                  style={faceIsMatch ? semanticPillStyle('PASS') : faceIsError ? semanticPillStyle('WARN') : semanticPillStyle('FAIL')}
                >
                  {faceIsMatch ? '✓ Match' : faceIsError ? '⚠ Unavailable' : '✕ Mismatch'}
                </span>
              </div>
              <div style={{ display: 'grid', gap: 4 }}>
                <DataRow label="Confidence" value={`${(result.face_verification.confidence * 100).toFixed(1)}%`} />
                <DataRow label="Distance" value={String(result.face_verification.distance)} />
                <DataRow label="Threshold" value={String(result.face_verification.threshold)} />
                <DataRow label="Model" value={result.face_verification.model} />
              </div>
            </div>
          ) : (
            <p style={{ fontSize: 13, color: palette.slate500, padding: '16px 0', textAlign: 'center' }}>
              No selfie provided. Upload a selfie to enable face verification.
            </p>
          )}
        </section>
      </div>

      {/* Risk breakdown + Report */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 20,
          marginTop: 20,
        }}
      >
        <section style={surface.card} aria-labelledby="breakdown-title">
          <h3 id="breakdown-title" style={surface.panelTitle}>
            Risk score breakdown
          </h3>

          <div style={{ marginBottom: 16 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 8,
                fontSize: 12,
                color: palette.slate500,
              }}
            >
              <span>Total contribution</span>
              <strong>{totalBreakdown} pts</strong>
            </div>

            <div
              role="presentation"
              style={{
                display: 'flex',
                height: 12,
                borderRadius: 2,
                overflow: 'hidden',
                border: `1px solid ${palette.slate200}`,
                background: palette.slate100,
              }}
            >
              {riskSegments.length > 0 ? (
                riskSegments.map(segment => (
                  <div
                    key={segment.label}
                    title={`${segment.label}: ${segment.value} pts`}
                    style={{
                      width: `${(segment.value / Math.max(totalBreakdown, 1)) * 100}%`,
                      background: segment.color,
                      minWidth: segment.value > 0 ? 4 : 0,
                    }}
                  />
                ))
              ) : (
                <div style={{ width: '100%', background: semantic.passBg }} />
              )}
            </div>

            <div style={{ display: 'grid', gap: 6, marginTop: 12 }}>
              {riskSegments.map(segment => (
                <div
                  key={segment.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: palette.slate700,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 10,
                        height: 10,
                        background: segment.color,
                        display: 'inline-block',
                        borderRadius: 2,
                      }}
                    />
                    <span>{segment.label} penalty</span>
                  </div>
                  <strong>{segment.value} pts</strong>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gap: 4 }}>
            <DataRow label="Validation penalty" value={`${validationPenalty} pts`} />
            <DataRow label="Tampering penalty" value={`${tamperingPenalty} pts`} />
            <DataRow label="Face penalty" value={`${facePenalty} pts`} />
          </div>

          {result.risk_reasons?.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <p
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: palette.slate500,
                  marginBottom: 6,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Reasons
              </p>
              {result.risk_reasons.map((r, i) => (
                <div
                  key={i}
                  style={{
                    fontSize: 12,
                    color: palette.slate700,
                    padding: '6px 0',
                    borderBottom: `1px solid ${palette.slate100}`,
                  }}
                >
                  • {r}
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          style={{
            ...surface.card,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'flex-start',
          }}
          aria-labelledby="report-title"
        >
          <h3 id="report-title" style={surface.panelTitle}>
            <FileDown size={16} aria-hidden="true" /> Compliance report
          </h3>
          <p style={{ fontSize: 14, color: palette.slate700, margin: '0 0 16px', lineHeight: 1.5 }}>
            Generate a PDF report containing all extracted fields, validation outcomes, tampering indicators, and risk scoring for inclusion in enforcement records.
          </p>
          <button
            onClick={downloadReport}
            disabled={!result.report_url}
            style={{
              ...(result.report_url ? button.primary : button.primaryDisabled),
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <FileDown size={16} aria-hidden="true" />
            {result.report_url ? 'Download PDF report' : 'Report not available'}
          </button>
        </section>
      </div>
    </div>
  )
}

function StatusRow({ pass, label, detail }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 12px',
        borderRadius: 4,
        border: `1px solid ${pass ? semanticPillStyle('PASS').border : semanticPillStyle('FAIL').border}`,
        background: pass ? semanticPillStyle('PASS').background : semanticPillStyle('FAIL').background,
        gap: 12,
      }}
    >
      <div>
        <span style={{ fontSize: 13, fontWeight: 600, color: palette.slate900, display: 'block' }}>
          {label}
        </span>
        {detail && (
          <span style={{ fontSize: 12, color: palette.slate500 }}>{detail}</span>
        )}
      </div>
      <span style={pass ? semanticPillStyle('PASS') : semanticPillStyle('FAIL')}>
        {pass ? '✓ PASS' : '✕ FAIL'}
      </span>
    </div>
  )
}

function RiskPill({ bucket, score }) {
  const styles = bucketStyle(bucket)
  const Icon = bucket === 'LOW' ? CheckCircle : bucket === 'MEDIUM' ? AlertTriangle : XCircle
  const label =
    bucket === 'LOW' ? '✓ LOW RISK' : bucket === 'MEDIUM' ? '⚠ MEDIUM RISK' : '✕ HIGH RISK'
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 16px',
        background: styles.bg,
        border: `1px solid ${styles.border}`,
        borderRadius: 4,
      }}
    >
      <Icon size={20} color={styles.icon} aria-hidden="true" />
      <div>
        <div style={{ fontSize: 13, fontWeight: 700, color: styles.text, letterSpacing: '0.04em' }}>
          {label}
        </div>
        <div style={{ fontSize: 12, color: palette.slate700 }}>
          Risk score: <strong>{score}/100</strong>
        </div>
      </div>
    </div>
  )
}

// Visible LOW -> MEDIUM -> HIGH severity scale with the score's position marked.
// Uses the existing backend thresholds (see styles.js).
function RiskSeverityScale({ score, bucket }) {
  const safeScore = Math.max(0, Math.min(100, Number(score) || 0))
  const colors = bucketStyle(bucket)
  const lowMax = 30
  const medMax = 70
  const lowMid = lowMax / 2
  const medMid = (lowMax + medMax) / 2
  const highMid = (medMax + 100) / 2

  return (
    <div
      role="group"
      aria-label="Risk severity scale"
      style={{
        marginTop: 24,
        paddingTop: 20,
        borderTop: `1px solid ${palette.slate200}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          marginBottom: 8,
        }}
      >
        <p
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: palette.slate500,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            margin: 0,
          }}
        >
          Risk severity scale
        </p>
        <p style={{ fontSize: 12, color: palette.slate500, margin: 0 }}>
          0–30 LOW · 31–70 MEDIUM · 71–100 HIGH
        </p>
      </div>

      <div
        style={{
          position: 'relative',
          padding: '24px 0 16px',
        }}
      >
        {/* The track itself */}
        <div
          aria-hidden="true"
          style={{
            position: 'relative',
            height: 10,
            borderRadius: 2,
            display: 'flex',
            border: `1px solid ${palette.slate200}`,
            overflow: 'hidden',
          }}
        >
          <div style={{ width: `${lowMax}%`, background: semantic.passBg }} />
          <div style={{ width: `${medMax - lowMax}%`, background: semantic.warnBg }} />
          <div style={{ width: `${100 - medMax}%`, background: semantic.failBg }} />
        </div>

        {/* Score marker */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 14,
            left: `calc(${safeScore}% )`,
            transform: 'translateX(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              width: 0,
              height: 0,
              borderLeft: '6px solid transparent',
              borderRight: '6px solid transparent',
              borderTop: `8px solid ${colors.icon}`,
              marginBottom: 2,
            }}
          />
          <div
            style={{
              background: colors.icon,
              color: palette.white,
              padding: '2px 8px',
              borderRadius: 2,
              fontSize: 11,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              border: `1px solid ${colors.icon}`,
            }}
          >
            {safeScore}
          </div>
        </div>

        {/* Segment tick labels */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11,
            color: palette.slate500,
            marginTop: 8,
            fontWeight: 600,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
          }}
        >
          <span style={{ color: semantic.pass }}>Low · {lowMid}</span>
          <span style={{ color: semantic.warn }}>Medium · {medMid}</span>
          <span style={{ color: semantic.fail }}>High · {highMid}</span>
        </div>
      </div>
    </div>
  )
}

function DataRow({ label, value }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        padding: '6px 0',
        borderBottom: `1px solid ${palette.slate100}`,
        gap: 12,
      }}
    >
      <span style={{ fontSize: 13, color: palette.slate500 }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: palette.slate900 }}>{value}</span>
    </div>
  )
}

function collectFindings(result) {
  const out = []
  ;(result.validation?.errors || []).forEach(e => out.push(`Validation error: ${e}`))
  ;(result.validation?.warnings || []).forEach(w => out.push(`Validation warning: ${w}`))
  if (result.tampering?.ela_detected) out.push('Tampering: ELA manipulation detected.')
  if (result.tampering?.metadata_edited)
    out.push(`Tampering: metadata edited (${result.tampering?.metadata_software || 'unknown software'}).`)
  if (result.tampering?.photo_inconsistent)
    out.push('Tampering: photo region noise is inconsistent with the rest of the document.')
  if (result.face_verification?.match === false)
    out.push('Face verification: mismatch between document portrait and provided selfie.')
  if (result.face_verification?.status === 'error')
    out.push('Face verification: engine unavailable, manual review required.')
  return out
}

function bucketStyle(bucket) {
  if (bucket === 'LOW') {
    return {
      bg: semantic.passBg,
      border: semantic.passBorder,
      text: semantic.pass,
      icon: semantic.pass,
    }
  }
  if (bucket === 'MEDIUM') {
    return {
      bg: semantic.warnBg,
      border: semantic.warnBorder,
      text: semantic.warn,
      icon: semantic.warn,
    }
  }
  return {
    bg: semantic.failBg,
    border: semantic.failBorder,
    text: semantic.fail,
    icon: semantic.fail,
  }
}

export default ResultsScreen