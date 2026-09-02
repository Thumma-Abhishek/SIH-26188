import React, { useEffect, useState, useRef } from 'react'
import { Upload, Camera, FileText, Shield, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { palette, button, surface, formLabel, formControl, helpText, neutralPillStyle, semanticPillStyle } from '../styles'

const API_URL = '/api'

const DOC_TYPES = [
  { value: 'nepal_citizenship', label: 'Nepalese Citizenship', desc: 'Citizenship Certificate' },
  { value: 'bhutan_cid', label: 'Bhutanese CID', desc: 'Citizen Identity Card' },
  { value: 'indian_epic', label: 'Indian Voter ID (EPIC)', desc: 'Electors Photo Identity Card' },
  { value: 'indian_passport', label: 'Indian Passport', desc: 'Machine Readable Passport' },
  { value: 'foreign_passport', label: 'Foreign Passport + Visa', desc: 'Passport with Indian Visa' },
]

function UploadScreen({ onResult }) {
  const [docType, setDocType] = useState('nepal_citizenship')
  const [docImage, setDocImage] = useState(null)
  const [docPreview, setDocPreview] = useState(null)
  const [selfie, setSelfie] = useState(null)
  const [selfiePreview, setSelfiePreview] = useState(null)
  const [faceSource, setFaceSource] = useState('upload')
  const [cameraState, setCameraState] = useState('idle')
  const [cameraCapture, setCameraCapture] = useState(null)
  const [cameraCapturePreview, setCameraCapturePreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [isDraggingDoc, setIsDraggingDoc] = useState(false)
  const docInputRef = useRef(null)
  const selfieInputRef = useRef(null)
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const isMountedRef = useRef(true)

  useEffect(() => () => {
    if (docPreview) URL.revokeObjectURL(docPreview)
  }, [docPreview])

  useEffect(() => () => {
    if (selfiePreview) URL.revokeObjectURL(selfiePreview)
  }, [selfiePreview])

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      streamRef.current?.getTracks().forEach(track => track.stop())
    }
  }, [])

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  const clearCameraCapture = () => {
    if (cameraCapturePreview) URL.revokeObjectURL(cameraCapturePreview)
    setCameraCapture(null)
    setCameraCapturePreview(null)
    setCameraState('idle')
  }

  const clearSelectedSelfie = () => {
    if (selfiePreview) URL.revokeObjectURL(selfiePreview)
    setSelfie(null)
    setSelfiePreview(null)
  }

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
      stopCamera()
      clearCameraCapture()
      if (selfiePreview) URL.revokeObjectURL(selfiePreview)
      setSelfie(file)
      setSelfiePreview(URL.createObjectURL(file))
      setFaceSource('upload')
      setError(null)
    }
  }

  const getCameraError = (cameraError) => {
    switch (cameraError?.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return 'Camera permission was denied. Allow camera access in your browser settings and try again.'
      case 'NotFoundError':
        return 'No camera is available on this device. You can upload a photo instead.'
      case 'NotReadableError':
        return 'The camera is already in use by another application. Close it and try again.'
      case 'OverconstrainedError':
        return 'The requested camera is unavailable. Try uploading a photo instead.'
      default:
        return 'Unable to start the camera. Use HTTPS or localhost and check that a camera is available.'
    }
  }

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera capture is not supported by this browser. Upload a photo instead.')
      return
    }

    stopCamera()
    clearCameraCapture()
    setFaceSource('camera')
    setError(null)
    setCameraState('starting')

    try {
      await new Promise(resolve => requestAnimationFrame(resolve))
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'user' } },
      })

      if (!isMountedRef.current || !videoRef.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }

      streamRef.current = stream
      videoRef.current.srcObject = stream
      await videoRef.current.play()
      setCameraState('live')
    } catch (cameraError) {
      stopCamera()
      setCameraState('idle')
      setError(getCameraError(cameraError))
    }
  }

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setError('Camera preview is not ready yet. Please wait a moment and try again.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setError('Could not prepare the captured photo. Please try again or upload a photo instead.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(blob => {
      if (!isMountedRef.current) {
        stopCamera()
        return
      }
      if (!blob) {
        setError('Could not capture a photo. Please try again or upload a photo instead.')
        return
      }

      const capturedFile = new File(
        [blob],
        `camera-selfie-${Date.now()}.jpg`,
        { type: 'image/jpeg' },
      )
      setCameraCapture(capturedFile)
      setCameraCapturePreview(URL.createObjectURL(capturedFile))
      stopCamera()
      setCameraState('captured')
    }, 'image/jpeg', 0.9)
  }

  const useCapturedPhoto = () => {
    if (!cameraCapture) return

    if (selfiePreview) URL.revokeObjectURL(selfiePreview)
    setSelfie(cameraCapture)
    setSelfiePreview(URL.createObjectURL(cameraCapture))
    if (cameraCapturePreview) URL.revokeObjectURL(cameraCapturePreview)
    setCameraCapture(null)
    setCameraCapturePreview(null)
    setCameraState('idle')
    setFaceSource('camera')
    setError(null)
  }

  const cancelCamera = () => {
    stopCamera()
    clearCameraCapture()
  }

  const selectUploadPhoto = () => {
    stopCamera()
    clearCameraCapture()
    setFaceSource('upload')
    selfieInputRef.current?.click()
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
      stopCamera()
      setLoading(false)
    }
  }

  const selectedDoc = DOC_TYPES.find(d => d.value === docType)
  const docAttached = !!docPreview
  const faceAttached = !!selfiePreview

  return (
    <div>
      {/* Page header */}
      <div
        style={{
          background: palette.white,
          border: `1px solid ${palette.border}`,
          borderLeft: `4px solid ${palette.accent}`,
          borderRadius: 4,
          padding: '20px 24px',
          marginBottom: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
          <Shield size={22} color={palette.navy} aria-hidden="true" />
          <h2 style={{ fontSize: 20, margin: 0, color: palette.navy, fontWeight: 700, letterSpacing: '0.01em' }}>
            Document Intake
          </h2>
          <span style={neutralPillStyle()}>Step 1 of 4</span>
        </div>
        <p style={{ fontSize: 14, color: palette.slate500, margin: 0, maxWidth: 720 }}>
          Provide a clear scan of the travel or identity document. Optionally add a live face image for biometric verification. All processing is performed against the SSB review workstation backend.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 20,
        }}
      >
        {/* Left: Upload Form */}
        <section style={surface.card} aria-labelledby="upload-form-title">
          <h3 id="upload-form-title" style={surface.panelTitle}>
            <FileText size={16} aria-hidden="true" /> Document Upload
          </h3>

          {/* Document Type */}
          <div style={{ marginBottom: 20 }}>
            <label htmlFor="doc-type" style={formLabel}>
              Document Type <span aria-hidden="true" style={{ color: palette.fail }}>*</span>
            </label>
            <select
              id="doc-type"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              style={formControl}
            >
              {DOC_TYPES.map(t => (
                <option key={t.value} value={t.value}>
                  {t.label} — {t.desc}
                </option>
              ))}
            </select>
            <p style={helpText}>
              Selected: <strong>{selectedDoc?.desc}</strong>
            </p>
          </div>

          {/* Document Image Upload */}
          <div style={{ marginBottom: 20 }}>
            <label style={formLabel}>
              Document Image <span aria-hidden="true" style={{ color: palette.fail }}>*</span>
            </label>
            <div
              role="button"
              tabIndex={0}
              aria-label="Upload document image"
              onClick={() => docInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  docInputRef.current?.click()
                }
              }}
              onDragOver={handleDocDragOver}
              onDragLeave={handleDocDragLeave}
              onDrop={handleDocDrop}
              style={{
                border: `1px dashed ${isDraggingDoc ? palette.accent : palette.borderStrong}`,
                borderRadius: 4,
                padding: '20px 16px',
                textAlign: 'center',
                cursor: loading ? 'not-allowed' : 'pointer',
                background: isDraggingDoc ? palette.accentSoft : palette.slate50,
                outline: 'none',
              }}
            >
              {docPreview ? (
                <img
                  src={docPreview}
                  alt="Document preview"
                  style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 4, border: `1px solid ${palette.slate200}` }}
                />
              ) : (
                <>
                  <Upload size={28} style={{ color: palette.slate400, marginBottom: 8 }} aria-hidden="true" />
                  <p style={{ fontSize: 14, color: palette.slate700, margin: '4px 0' }}>
                    Click or drag a document image here
                  </p>
                  <p style={{ fontSize: 12, color: palette.slate500, margin: 0 }}>
                    PNG, JPG, JPEG up to 16 MB
                  </p>
                </>
              )}
              <input
                ref={docInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.gif,.bmp,.tiff,.webp"
                onChange={handleDocChange}
                style={{ display: 'none' }}
                aria-hidden="true"
              />
            </div>
            {docAttached && (
              <p style={{ ...helpText, display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={14} color={semanticPillStyle('PASS').color} aria-hidden="true" />
                Document image attached and ready for screening.
              </p>
            )}
          </div>

          {/* Face verification */}
          <fieldset
            style={{
              border: `1px solid ${palette.slate200}`,
              borderRadius: 4,
              padding: 16,
              marginBottom: 20,
            }}
          >
            <legend style={{ ...formLabel, marginBottom: 0, padding: '0 6px' }}>
              Face Verification <span style={{ color: palette.slate500, fontWeight: 400 }}>(optional)</span>
            </legend>
            <p style={{ fontSize: 12, color: palette.slate500, margin: '4px 0 10px' }}>
              Choose how to provide a face image.
            </p>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={startCamera}
                disabled={loading}
                style={{
                  ...(faceSource === 'camera' ? button.primary : button.secondary),
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Camera size={16} aria-hidden="true" /> Use Camera
              </button>
              <button
                type="button"
                onClick={selectUploadPhoto}
                disabled={loading}
                style={{
                  ...(faceSource === 'upload' ? button.primary : button.secondary),
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Upload size={16} aria-hidden="true" /> Upload Photo
              </button>
            </div>

            <input
              ref={selfieInputRef}
              type="file"
              accept=".png,.jpg,.jpeg"
              onChange={handleSelfieChange}
              style={{ display: 'none' }}
              aria-hidden="true"
            />

            {(cameraState === 'starting' || cameraState === 'live') && (
              <div style={facePanelStyle}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  aria-label="Live camera preview"
                  style={mediaStyle}
                />
                {cameraState === 'starting' ? (
                  <div style={cameraActionsStyle}>
                    <span style={{ fontSize: 13, color: palette.slate500 }}>Requesting camera access…</span>
                    <button type="button" onClick={cancelCamera} style={button.secondary}>
                      Cancel Camera
                    </button>
                  </div>
                ) : (
                  <div style={cameraActionsStyle}>
                    <button type="button" onClick={capturePhoto} style={button.primary}>
                      Capture Photo
                    </button>
                    <button type="button" onClick={cancelCamera} style={button.secondary}>
                      Cancel Camera
                    </button>
                  </div>
                )}
              </div>
            )}

            {cameraState === 'captured' && cameraCapturePreview && (
              <div style={facePanelStyle}>
                <img
                  src={cameraCapturePreview}
                  alt="Captured camera photo"
                  style={mediaStyle}
                />
                <div style={cameraActionsStyle}>
                  <button type="button" onClick={startCamera} style={button.secondary}>
                    Retake
                  </button>
                  <button type="button" onClick={useCapturedPhoto} style={button.primary}>
                    Use This Photo
                  </button>
                </div>
              </div>
            )}

            {cameraState === 'idle' && selfiePreview && (
              <div style={facePanelStyle}>
                <img
                  src={selfiePreview}
                  alt="Selected face preview"
                  style={mediaStyle}
                />
                <div style={cameraActionsStyle}>
                  <button type="button" onClick={selectUploadPhoto} style={button.secondary}>
                    Replace Photo
                  </button>
                  <button type="button" onClick={clearSelectedSelfie} style={button.secondary}>
                    Remove Photo
                  </button>
                </div>
              </div>
            )}
          </fieldset>

          {/* Error */}
          {error && (
            <div
              role="alert"
              style={{
                background: semanticPillStyle('FAIL').background,
                color: semanticPillStyle('FAIL').color,
                border: `1px solid ${semanticPillStyle('FAIL').border}`,
                padding: '10px 14px',
                borderRadius: 4,
                marginBottom: 16,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <AlertTriangle size={16} aria-hidden="true" /> {error}
            </div>
          )}

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={loading}
            aria-busy={loading || undefined}
            style={{
              ...(loading ? button.primaryDisabled : button.primary),
              width: '100%',
              padding: '12px 18px',
              fontSize: 15,
            }}
          >
            {loading ? 'Analyzing document…' : 'Screen document'}
          </button>
          <p style={{ ...helpText, textAlign: 'center' }}>
            Document {docAttached ? 'ready' : 'required'} · Face image {faceAttached ? 'attached' : 'optional'}
          </p>
        </section>

        {/* Right: Info Panel */}
        <aside style={surface.card} aria-labelledby="how-it-works-title">
          <h3 id="how-it-works-title" style={surface.panelTitle}>
            How It Works
          </h3>

          {[
            { step: 1, title: 'OCR Extraction', desc: 'Tesseract / EasyOCR reads all text fields from the document image.' },
            { step: 2, title: 'Field Validation', desc: 'Checks district codes, CID formats, EPIC numbers against official databases.' },
            { step: 3, title: 'Tamper Detection', desc: 'ELA + metadata analysis detects digital manipulation and photo replacement.' },
            { step: 4, title: 'Face Verification', desc: 'DeepFace compares the document photo with a live selfie when provided.' },
            { step: 5, title: 'Risk Scoring', desc: 'Weighted 0–100 score mapped to LOW / MEDIUM / HIGH risk.' },
          ].map(item => (
            <div key={item.step} style={{ display: 'flex', gap: 14, marginBottom: 16, alignItems: 'flex-start' }}>
              <div
                aria-hidden="true"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 4,
                  background: palette.slate100,
                  color: palette.navy,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 13,
                  flexShrink: 0,
                  border: `1px solid ${palette.slate200}`,
                }}
              >
                {item.step}
              </div>
              <div>
                <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 2, color: palette.slate900 }}>
                  {item.title}
                </p>
                <p style={{ fontSize: 13, color: palette.slate500, margin: 0, lineHeight: 1.5 }}>
                  {item.desc}
                </p>
              </div>
            </div>
          ))}

          <div
            style={{
              background: palette.slate50,
              borderRadius: 4,
              padding: 14,
              marginTop: 8,
              border: `1px solid ${palette.slate200}`,
              borderLeft: `3px solid ${palette.accent}`,
            }}
          >
            <p style={{ fontSize: 12, fontWeight: 700, color: palette.navy, margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Demo Tip
            </p>
            <p style={{ fontSize: 12, color: palette.slate700, margin: 0, lineHeight: 1.5 }}>
              Use the synthetic documents in <code>sih26188_demo_documents/</code> to exercise
              the system. The fake-district Nepalese citizenship sample is intended to
              produce a HIGH risk outcome.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

const facePanelStyle = {
  border: `1px solid ${palette.slate300}`,
  borderRadius: 4,
  padding: 12,
  textAlign: 'center',
  background: palette.slate50,
}

const mediaStyle = {
  width: '100%',
  maxHeight: 220,
  objectFit: 'cover',
  borderRadius: 4,
  background: '#222',
  border: `1px solid ${palette.slate200}`,
}

const cameraActionsStyle = {
  display: 'flex',
  justifyContent: 'center',
  gap: 8,
  marginTop: 10,
  flexWrap: 'wrap',
}

export default UploadScreen