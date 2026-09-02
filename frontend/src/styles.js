// Shared design tokens and helpers for SSB Document Verifier.
// Visual language: institutional / government workstation — navy + slate
// neutrals, restrained accents, semantic color reserved for risk/pass/fail.

export const palette = {
  navy: '#0f1d3a',
  navy700: '#1c2d57',
  navy500: '#3b4a73',
  slate900: '#0f172a',
  slate700: '#334155',
  slate500: '#64748b',
  slate400: '#94a3b8',
  slate300: '#cbd5e1',
  slate200: '#e2e8f0',
  slate100: '#f1f5f9',
  slate50: '#f8fafc',
  white: '#ffffff',
  border: '#d6dce5',
  borderStrong: '#aab4c4',
  bg: '#eef1f6',
  accent: '#1f3a8a',
  accentHover: '#162b66',
  accentSoft: '#e6ecf6',
}

export const semantic = {
  pass: '#1f7a3a',
  passBg: '#eaf5ed',
  passBorder: '#b7dcc1',
  warn: '#a16207',
  warnBg: '#fdf6e3',
  warnBorder: '#e7d39a',
  fail: '#a4262c',
  failBg: '#fbecec',
  failBorder: '#e8b9bc',
}

// Use the backend's own thresholds (risk_scorer.py):
//   0–30  GREEN  -> LOW
//   31–70 YELLOW -> MEDIUM
//   71–100 RED   -> HIGH
export const RISK_THRESHOLDS = { lowMax: 30, medMax: 70 }

export function classifyRisk(score) {
  const s = Number(score) || 0
  if (s <= RISK_THRESHOLDS.lowMax) return 'LOW'
  if (s <= RISK_THRESHOLDS.medMax) return 'MEDIUM'
  return 'HIGH'
}

// Map the backend's GREEN/YELLOW/RED level string to a friendly bucket
// without touching backend code.
export function levelToBucket(level) {
  if (level === 'GREEN') return 'LOW'
  if (level === 'YELLOW') return 'MEDIUM'
  if (level === 'RED') return 'HIGH'
  return classifyRisk(0)
}

// Primary surfaces and cards.
export const surface = {
  appBg: palette.bg,
  card: {
    background: palette.white,
    border: `1px solid ${palette.border}`,
    borderRadius: 6,
    padding: 24,
    boxShadow: '0 1px 0 rgba(15, 29, 58, 0.04)',
  },
  panelTitle: {
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: palette.slate700,
    marginBottom: 16,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    borderBottom: `1px solid ${palette.slate200}`,
    paddingBottom: 10,
  },
}

export const button = {
  primary: {
    background: palette.accent,
    color: palette.white,
    border: `1px solid ${palette.accent}`,
    padding: '10px 18px',
    borderRadius: 4,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    letterSpacing: '0.01em',
  },
  primaryDisabled: {
    background: palette.slate300,
    color: palette.white,
    border: `1px solid ${palette.slate300}`,
    padding: '10px 18px',
    borderRadius: 4,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'not-allowed',
  },
  secondary: {
    background: palette.white,
    color: palette.navy,
    border: `1px solid ${palette.borderStrong}`,
    padding: '10px 18px',
    borderRadius: 4,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  ghost: {
    background: 'transparent',
    color: palette.navy,
    border: `1px solid transparent`,
    padding: '8px 12px',
    borderRadius: 4,
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
}

// Neutral pill — used for ordinary process/system statuses
// (REQUIRED, ACTIVE, LOADED, ATTACHED, SYSTEM ONLINE, document type tags).
export function neutralPillStyle() {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    fontWeight: 600,
    padding: '3px 10px',
    borderRadius: 3,
    background: palette.slate100,
    color: palette.slate700,
    border: `1px solid ${palette.slate200}`,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  }
}

// Semantic pill — reserved for actual risk / pass / fail outcomes.
export function semanticPillStyle(bucket) {
  if (bucket === 'PASS' || bucket === 'LOW') {
    return {
      ...neutralPillStyle(),
      background: semantic.passBg,
      color: semantic.pass,
      border: `1px solid ${semantic.passBorder}`,
    }
  }
  if (bucket === 'WARN' || bucket === 'MEDIUM' || bucket === 'UNAVAILABLE') {
    return {
      ...neutralPillStyle(),
      background: semantic.warnBg,
      color: semantic.warn,
      border: `1px solid ${semantic.warnBorder}`,
    }
  }
  // FAIL / HIGH
  return {
    ...neutralPillStyle(),
    background: semantic.failBg,
    color: semantic.fail,
    border: `1px solid ${semantic.failBorder}`,
  }
}

// Form controls.
export const formLabel = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  color: palette.slate700,
  marginBottom: 6,
  letterSpacing: '0.01em',
}

export const formControl = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 4,
  border: `1px solid ${palette.borderStrong}`,
  fontSize: 14,
  background: palette.white,
  color: palette.slate900,
}

export const helpText = {
  fontSize: 12,
  color: palette.slate500,
  marginTop: 6,
}

// Status row inside a card. Pass/fail = semantic; otherwise neutral.
export function statusRow({ pass, label, detail }) {
  const bucket = pass ? 'PASS' : 'FAIL'
  const s = bucket === 'PASS' ? semantic.pass : semantic.fail
  return {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 12px',
    borderRadius: 4,
    background: bucket === 'PASS' ? semantic.passBg : semantic.failBg,
    border: `1px solid ${bucket === 'PASS' ? semantic.passBorder : semantic.failBorder}`,
  }
}