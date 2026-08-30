import React, { useEffect, useState, useRef } from 'react'
import { Upload, Camera, FileText, Shield, AlertTriangle } from 'lucide-react'

const API_URL = '/api'

const DOC_TYPES = [
  { value: 'nepal_citizenship', label: '🇳🇵 Nepalese Citizenship', desc: 'Citizenship Certificate' },
  { value: 'bhutan_cid', label: '🇧🇹 Bhutanese CID', desc: 'Citizen Identity Card' },
  { value: 'indian_epic', label: '🇮🇳 Indian Voter ID (EPIC)', desc: 'Electors Photo Identity Card' },
  { value: 'indian_passport', label: '🇮🇳 Indian Passport', desc: 'Machine Readable Passport' },
  { value: 'foreign_passport', label: '🌍 Foreign Passport + Visa', desc: 'Passport with Indian Visa' },
]

function UploadScreen({ onResult }) {
  const [docType, setDocType] = useState('nepal_citizenship')
  const [docImage, setDocImage] = useState(null)
  const [docPreview, setDocPreview] = useState(null)
  const [selfie, setSelfie] = useState(null)
  const [selfiePreview, setSelfiePreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [isDraggingDoc, setIsDraggingDoc] = useState(false)
  const docInputRef = useRef(null)
  const selfieInputRef = useRef(null)

  useEffect(() => () => {
    if (docPreview) URL.revokeObjectURL(docPreview)
  }, [docPreview])

  useEffect(() => () => {
    if (selfiePreview) URL.revokeObjectURL(selfiePreview)
  }, [selfiePreview])

  const handleDocFile = (file) => {
    if (!file) return

    const isAllowedImage = /\.(png|jpg|jpeg|gif|bmp|tiff|webp)$/i.test(file.name)
    if (!isAllowedImage) {
      setError('Please upload a valid image file (PNG, JPG, JPEG, GIF, BMP, TIFF, WEBP)')
      return
    }

    if (docPreview) URL.revokeObjectURL(docPreview)
    setDocImage(file)
    setDocPreview(URL.createObjectURL(file))
    setError(null)
  }

  const handleDocChange = (e) => {
    handleDocFile(e.target.files?.[0])
  }

  const handleDocDragOver = (e) => {
    e.preventDefault()
    if (!loading) {
      setIsDraggingDoc(true)
    }
  }

  const handleDocDragLeave = (e) => {
    e.preventDefault()
    setIsDraggingDoc(false)
  }

  const handleDocDrop = (e) => {
    e.preventDefault()
    setIsDraggingDoc(false)
    handleDocFile(e.dataTransfer.files?.[0])
  }

  const handleSelfieChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      if (!/\.(png|jpg|jpeg|gif|bmp|tiff|webp)$/i.test(file.name)) {
        setError('Please upload a valid selfie image file')
        return
      }
      if (selfiePreview) URL.revokeObjectURL(selfiePreview)
      setSelfie(file)
      setSelfiePreview(URL.createObjectURL(file))
    }
  }

  const handleSubmit = async () => {
    if (!docImage) {
      setError('Please upload a document image')
      return
    }

    setLoading(true)
    setError(null)

    const formData = new FormData()
    formData.append('document', docImage)
    formData.append('document_type', docType)
    if (selfie) formData.append('selfie', selfie)

    try {
      const response = await fetch(`${API_URL}/screen`, {
        method: 'POST',
        body: formData,
      })

      const data = await response.json()
      if (!data.success) {
        setError(data.error || 'Screening failed')
      } else {
        onResult(data)
      }
    } catch (err) {
      setError('Network error. Is the backend running on port 5000?')
    } finally {
      setLoading(false)
    }
  }

  const selectedDoc = DOC_TYPES.find(d => d.value === docType)

  return (
    <div>
      {/* Hero */}
      <div style={{
        background: 'linear-gradient(135deg, #1a237e 0%, #3949ab 100%)',
        borderRadius: 16,
        padding: '40px 32px',
        color: 'white',
        marginBottom: 24,
        textAlign: 'center'
      }}>
        <Shield size={48} style={{ marginBottom: 12, opacity: 0.9 }} />
        <h2 style={{ fontSize: 28, marginBottom: 8 }}>AI-Powered Border Document Screening</h2>
        <p style={{ opacity: 0.85, fontSize: 15, maxWidth: 600, margin: '0 auto' }}>
          Verify Nepalese, Bhutanese, and Indian documents in seconds.
          Detect tampering, validate fields, and match faces against live selfies.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {/* Left: Upload Form */}
        <div style={{
          background: 'white',
          borderRadius: 12,
          padding: 28,
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
          <h3 style={{ fontSize: 18, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText size={20} /> Document Upload
          </h3>

          {/* Document Type */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555', marginBottom: 8 }}>
              Document Type
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: 8,
                border: '1px solid #ddd',
                fontSize: 14,
                background: 'white',
                cursor: 'pointer'
              }}
            >
              {DOC_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label} — {t.desc}</option>
              ))}
            </select>
            <p style={{ fontSize: 12, color: '#888', marginTop: 6 }}>
              Selected: <strong>{selectedDoc?.desc}</strong>
            </p>
          </div>

          {/* Document Image Upload */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555', marginBottom: 8 }}>
              Document Image <span style={{ color: '#e53935' }}>*</span>
            </label>
            <div
              onClick={() => docInputRef.current?.click()}
              onDragOver={handleDocDragOver}
              onDragLeave={handleDocDragLeave}
              onDrop={handleDocDrop}
              style={{
                border: '2px dashed ' + (isDraggingDoc ? '#ff9800' : docPreview ? '#4caf50' : '#ccc'),
                borderRadius: 10,
                padding: '24px 16px',
                textAlign: 'center',
                cursor: 'pointer',
                background: isDraggingDoc ? '#fff3e0' : docPreview ? '#f1f8e9' : '#fafafa',
                transition: 'all 0.2s',
                boxShadow: isDraggingDoc ? '0 0 0 3px rgba(255, 152, 0, 0.15)' : 'none'
              }}
            >
              {docPreview ? (
                <img src={docPreview} alt="Document preview" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 6 }} />
              ) : (
                <>
                  <Upload size={32} style={{ color: '#888', marginBottom: 8 }} />
                  <p style={{ fontSize: 14, color: '#666' }}>Click to upload document image</p>
                  <p style={{ fontSize: 12, color: '#999' }}>PNG, JPG, JPEG up to 16MB</p>
                </>
              )}
              <input
                ref={docInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.gif,.bmp,.tiff,.webp"
                onChange={handleDocChange}
                style={{ display: 'none' }}
              />
            </div>
          </div>

          {/* Selfie Upload */}
          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555', marginBottom: 8 }}>
              Live Selfie <span style={{ color: '#888', fontWeight: 400 }}>(optional)</span>
            </label>
            <div
              onClick={() => selfieInputRef.current?.click()}
              style={{
                border: '2px dashed ' + (selfiePreview ? '#4caf50' : '#ccc'),
                borderRadius: 10,
                padding: '20px 16px',
                textAlign: 'center',
                cursor: 'pointer',
                background: selfiePreview ? '#f1f8e9' : '#fafafa'
              }}
            >
              {selfiePreview ? (
                <img src={selfiePreview} alt="Selfie preview" style={{ maxWidth: '100%', maxHeight: 140, borderRadius: 6 }} />
              ) : (
                <>
                  <Camera size={28} style={{ color: '#888', marginBottom: 6 }} />
                  <p style={{ fontSize: 13, color: '#666' }}>Click to capture/upload selfie</p>
                </>
              )}
              <input
                ref={selfieInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.gif,.bmp,.tiff,.webp"
                capture="user"
                onChange={handleSelfieChange}
                style={{ display: 'none' }}
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div style={{
              background: '#ffebee',
              color: '#c62828',
              padding: '12px 16px',
              borderRadius: 8,
              marginBottom: 16,
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}>
              <AlertTriangle size={16} /> {error}
            </div>
          )}

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={loading}
            style={{
              width: '100%',
              padding: '14px',
              background: loading ? '#ccc' : '#ff9800',
              color: 'white',
              border: 'none',
              borderRadius: 8,
              fontSize: 16,
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s'
            }}
          >
            {loading ? 'Analyzing Document...' : '🔍 Screen Document'}
          </button>
        </div>

        {/* Right: Info Panel */}
        <div style={{
          background: 'white',
          borderRadius: 12,
          padding: 28,
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
          <h3 style={{ fontSize: 18, marginBottom: 20 }}>How It Works</h3>

          {[
            { step: 1, title: 'OCR Extraction', desc: 'Tesseract/EasyOCR reads all text fields from the document image.' },
            { step: 2, title: 'Field Validation', desc: 'Checks district codes, CID formats, EPIC numbers against official databases.' },
            { step: 3, title: 'Tamper Detection', desc: 'ELA + metadata analysis detects digital manipulation and photo replacement.' },
            { step: 4, title: 'Face Verification', desc: 'DeepFace compares document photo with live selfie (if provided).' },
            { step: 5, title: 'Risk Scoring', desc: 'Weighted 0-100 score with GREEN/YELLOW/RED classification.' },
          ].map(item => (
            <div key={item.step} style={{ display: 'flex', gap: 14, marginBottom: 18 }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: '#e8eaf6', color: '#1a237e',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 'bold', fontSize: 14, flexShrink: 0
              }}>{item.step}</div>
              <div>
                <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>{item.title}</p>
                <p style={{ fontSize: 13, color: '#666', lineHeight: 1.5 }}>{item.desc}</p>
              </div>
            </div>
          ))}

          <div style={{
            background: '#fff3e0',
            borderRadius: 8,
            padding: 16,
            marginTop: 8,
            borderLeft: '4px solid #ff9800'
          }}>
            <p style={{ fontSize: 13, color: '#e65100', fontWeight: 600, marginBottom: 4 }}>
              ⚡ Hackathon Tip
            </p>
            <p style={{ fontSize: 12, color: '#666', lineHeight: 1.5 }}>
              Use the synthetic documents from <code>sih26188_demo_documents/</code> to test.
              Try the "fake district 88" Nepal citizenship — it should trigger RED.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default UploadScreen
