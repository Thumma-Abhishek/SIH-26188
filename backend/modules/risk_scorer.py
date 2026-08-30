"""
Module 5: Risk Scoring Engine
Combines all module outputs into a 0-100 risk score
"""

def calculate_risk_score(extracted_data, validation_results, tamper_results, face_result=None):
    """
    Calculate risk score (0-100) based on:
    - Validation failures (geographic 75, format 40, dates 10, blacklist 30)
    - Tampering indicators (max 40 points)
    - Face mismatch (75 points) or verification uncertainty (35 points)
    """
    score = 0
    reasons = []

    # === VALIDATION FAILURES ===
    validation_score, validation_reasons = score_from_validation(validation_results)
    score += validation_score
    reasons.extend(validation_reasons)

    # === TAMPERING INDICATORS (max 40) ===
    if tamper_results.get('ela_detected'):
        score += 15
        reasons.append("Digital manipulation detected (ELA)")

    if tamper_results.get('metadata_edited'):
        score += 10
        reasons.append(f"Metadata shows editing software: {tamper_results.get('metadata_software')}")

    if tamper_results.get('photo_inconsistent'):
        score += 15
        reasons.append("Photo region noise inconsistent with document")

    # === FACE VERIFICATION ===
    face_penalty, face_reason = score_from_face(face_result)
    score += face_penalty
    if face_reason:
        reasons.append(face_reason)

    # Cap at 100
    final_score = min(score, 100)

    # Determine level
    if final_score <= 30:
        level = 'GREEN'
        action = 'CLEAR — Proceed'
    elif final_score <= 70:
        level = 'YELLOW'
        action = 'SUSPICIOUS — Secondary inspection required'
    else:
        level = 'RED'
        action = 'HIGH RISK — Detain and investigate'

    return {
        'score': final_score,
        'level': level,
        'action': action,
        'reasons': reasons,
        'breakdown': {
            'validation_penalty': validation_score,
            'tampering_penalty': min(score_from_tampering(tamper_results), 40),
            'face_penalty': face_penalty,
        }
    }

def score_from_validation(v):
    score = 0
    reasons = []
    errors = v.get('errors', [])
    lower_errors = [error.lower() for error in errors]

    if not v.get('valid_district', True):
        score += 75
        reasons.append("District/constituency validation failed")

    has_separate_format_error = any(
        not any(term in error for term in (
            'district', 'constituency', 'dzongkhag',
            'blacklist', 'date', 'expired'
        ))
        for error in lower_errors
    )
    if not v.get('valid_format', True) and (
        has_separate_format_error or not errors
    ):
        # A structural document failure must never remain in the CLEAR band
        # (0-30).  It warrants a manual review even when no other signal is
        # present, while still being less severe than a failed geographic
        # validation.
        score += 40
        reasons.append("Invalid document format")

    if not v.get('valid_dates', True):
        score += 10
        reasons.append("Date validation failed")

    if any('blacklist' in error for error in lower_errors):
        score += 30
        reasons.append("Document is BLACKLISTED")

    return score, reasons

def score_from_tampering(t):
    s = 0
    if t.get('ela_detected'): s += 15
    if t.get('metadata_edited'): s += 10
    if t.get('photo_inconsistent'): s += 15
    return s

def score_from_face(face_result):
    if face_result is None:
        return 0, None

    if face_result.get('status') == 'error':
        return 35, "Face verification unavailable — manual review required"

    if face_result.get('match') is False:
        return 75, "Face verification failed — possible impersonation"

    return 0, None
