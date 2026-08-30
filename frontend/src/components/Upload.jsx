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
      // Render the video element before a stream is attached to it.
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

          {/* Face verification */}
          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#555', marginBottom: 8 }}>
              Face Verification <span style={{ color: '#888', fontWeight: 400 }}>(optional)</span>
            </label>
            <p style={{ fontSize: 12, color: '#777', margin: '0 0 10px' }}>Choose how to provide a face image.</p>
            <div style={{ display: 'flex', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
              <button type="button" onClick={startCamera} disabled={loading} style={faceSource === 'camera' ? selectedFaceButton : faceButton}>
                <Camera size={16} /> Use Camera
              </button>
              <button type="button" onClick={selectUploadPhoto} disabled={loading} style={faceSource === 'upload' ? selectedFaceButton : faceButton}>
                <Upload size={16} /> Upload Photo
              </button>
            </div>

            <input
              ref={selfieInputRef}
              type="file"
              accept=".png,.jpg,.jpeg"
              onChange={handleSelfieChange}
              style={{ display: 'none' }}
            />

            {(cameraState === 'starting' || cameraState === 'live') && (
              <div style={facePanelStyle}>
                <video ref={videoRef} autoPlay playsInline muted aria-label="Live camera preview" style={mediaStyle} />
                {cameraState === 'starting' ? (
                  <div style={cameraActionsStyle}>
                    <span style={{ fontSize: 13, color: '#555', alignSelf: 'center' }}>Requesting camera access…</span>
                    <button type="button" onClick={cancelCamera} style={secondaryFaceButton}>Cancel Camera</button>
                  </div>
                ) : (
                  <div style={cameraActionsStyle}>
                    <button type="button" onClick={capturePhoto} style={primaryFaceButton}>Capture Photo</button>
                    <button type="button" onClick={cancelCamera} style={secondaryFaceButton}>Cancel Camera</button>
                  </div>
                )}
              </div>
            )}

            {cameraState === 'captured' && cameraCapturePreview && (
              <div style={facePanelStyle}>
                <img src={cameraCapturePreview} alt="Captured camera photo" style={mediaStyle} />
                <div style={cameraActionsStyle}>
                  <button type="button" onClick={startCamera} style={secondaryFaceButton}>Retake</button>
                  <button type="button" onClick={useCapturedPhoto} style={primaryFaceButton}>Use This Photo</button>
                </div>
              </div>
            )}

            {cameraState === 'idle' && selfiePreview && (
              <div style={facePanelStyle}>
                <img src={selfiePreview} alt="Selected face preview" style={mediaStyle} />
                <div style={cameraActionsStyle}>
                  <button type="button" onClick={selectUploadPhoto} style={secondaryFaceButton}>Replace Photo</button>
                  <button type="button" onClick={clearSelectedSelfie} style={secondaryFaceButton}>Remove Photo</button>
                </div>
              </div>
            )}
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

const faceButton = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 12px',
  borderRadius: 7, border: '1px solid #b8c1d1', background: 'white', color: '#1a237e',
  cursor: 'pointer', fontSize: 13, fontWeight: 600,
}

const selectedFaceButton = {
  ...faceButton, border: '1px solid #1a237e', background: '#e8eaf6',
}

const facePanelStyle = {
  border: '2px dashed #4caf50', borderRadius: 10, padding: 12,
  textAlign: 'center', background: '#f8fbf8',
}

const mediaStyle = {
  width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 7, background: '#222',
}

const cameraActionsStyle = {
  display: 'flex', justifyContent: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap',
}

const primaryFaceButton = {
  padding: '9px 12px', borderRadius: 7, border: 'none', background: '#1a237e',
  color: 'white', cursor: 'pointer', fontSize: 13, fontWeight: 600,
}

const secondaryFaceButton = {
  padding: '9px 12px', borderRadius: 7, border: '1px solid #b8c1d1', background: 'white',
  color: '#1a237e', cursor: 'pointer', fontSize: 13, fontWeight: 600,
}
