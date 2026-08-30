"""
Module 3: Tampering Detection Engine
ELA (Error Level Analysis) + Metadata Analysis + Photo Consistency
"""

import cv2
import numpy as np
from PIL import Image
from PIL.ExifTags import TAGS
import os
import tempfile


def find_tampered_regions(ela_image):
    """Analyze an ELA image and return bounding boxes for unusually high-error areas."""
    if ela_image is None:
        return []

    if isinstance(ela_image, Image.Image):
        image = np.asarray(ela_image.convert('RGB'))
    else:
        image = np.asarray(ela_image)

    if image.size == 0:
        return []

    if image.ndim == 2:
        gray = image.astype(np.uint8)
    elif image.ndim == 3:
        if image.shape[2] == 4:
            image = cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)
        if image.shape[2] == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            return []
    else:
        return []

    # Slight blur reduces noise before thresholding.
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)

    # High-error ELA pixels are typically much brighter than the rest of the image.
    threshold_value = max(30, int(np.percentile(blurred, 95)))
    _, thresh = cv2.threshold(blurred, threshold_value, 255, cv2.THRESH_BINARY)

    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    image_area = gray.shape[0] * gray.shape[1]
    min_area = max(50, int(image_area * 0.0005))

    boxes = []
    for contour in contours:
        area = cv2.contourArea(contour)
        if area < min_area:
            continue

        x, y, width, height = cv2.boundingRect(contour)
        boxes.append({
            'x': int(x),
            'y': int(y),
            'width': int(width),
            'height': int(height),
            'area': int(area),
        })

    return boxes


def error_level_analysis(image_path, quality=90, threshold=0.05):
    """
    Error Level Analysis: Re-save image at known quality, compare difference.
    Tampered regions often have different compression artifacts.
    """
    try:
        original = cv2.imread(image_path)
        if original is None:
            return {'ela_detected': False, 'ela_ratio': 0, 'ela_error': 'Could not load image'}

        # Close the descriptor before OpenCV writes so this works on Windows.
        file_descriptor, temp_path = tempfile.mkstemp(suffix='.jpg')
        os.close(file_descriptor)
        cv2.imwrite(temp_path, original, [cv2.IMWRITE_JPEG_QUALITY, quality])
        compressed = cv2.imread(temp_path)
        os.remove(temp_path)

        # Compute absolute difference
        diff = cv2.absdiff(original, compressed)
        diff = cv2.multiply(diff, (15, 15, 15))

        # Threshold to find high-error regions
        gray = cv2.cvtColor(diff, cv2.COLOR_BGR2GRAY)
        _, thresh = cv2.threshold(gray, 50, 255, cv2.THRESH_BINARY)

        tamper_ratio = np.count_nonzero(thresh) / (thresh.shape[0] * thresh.shape[1])

        return {
            'ela_detected': bool(tamper_ratio > threshold),
            'ela_ratio': float(round(tamper_ratio, 4)),
            'ela_threshold': threshold,
            # High-error areas are reviewer leads, not proof of alteration.
            'suspected_regions': find_tampered_regions(diff),
        }
    except Exception as e:
        return {'ela_detected': False, 'ela_ratio': 0, 'ela_error': str(e)}

def check_metadata(image_path):
    """Check EXIF metadata for editing software traces"""
    try:
        img = Image.open(image_path)
        exif = img._getexif()

        if not exif:
            return {'metadata_edited': False, 'metadata_software': None}

        # Get software tag
        software = ""
        for tag_id, value in exif.items():
            tag = TAGS.get(tag_id, tag_id)
            if tag == "Software":
                software = str(value)
                break

        suspicious_software = ['Photoshop', 'GIMP', 'Paint.NET', 'Canva', 'Figma', 'Adobe']
        is_edited = any(s.lower() in software.lower() for s in suspicious_software)

        return {
            'metadata_edited': bool(is_edited),
            'metadata_software': software if software else None,
        }
    except Exception as e:
        return {'metadata_edited': False, 'metadata_software': None, 'metadata_error': str(e)}

def photo_noise_analysis(image_path, photo_bbox=None, threshold=15.0):
    """
    Compare noise levels between photo region and rest of document.
    If photo was replaced, noise characteristics may differ.
    """
    try:
        img = cv2.imread(image_path)
        if img is None:
            return {'photo_inconsistent': False, 'photo_noise_diff': 0}

        h, w = img.shape[:2]

        # If no bbox provided, assume photo is top-left quadrant
        if photo_bbox is None:
            photo_bbox = (int(w*0.05), int(h*0.15), int(w*0.25), int(h*0.35))

        x, y, pw, ph = photo_bbox
        x, y = max(0, x), max(0, y)
        pw, ph = min(pw, w-x), min(ph, h-y)

        photo_region = img[y:y+ph, x:x+pw]

        # Rest of image (non-photo regions)
        mask = np.ones((h, w), dtype=np.uint8)
        mask[y:y+ph, x:x+pw] = 0
        rest_region = img[mask == 1]

        if len(rest_region) == 0 or photo_region.size == 0:
            return {'photo_inconsistent': False, 'photo_noise_diff': 0}

        # Compute standard deviation as noise proxy
        photo_noise = np.std(photo_region)
        rest_noise = np.std(rest_region)

        noise_diff = abs(photo_noise - rest_noise)

        return {
            'photo_inconsistent': bool(noise_diff > threshold),
            'photo_noise_diff': float(round(noise_diff, 2)),
            'photo_noise_threshold': threshold,
        }
    except Exception as e:
        return {'photo_inconsistent': False, 'photo_noise_diff': 0, 'photo_error': str(e)}

def detect_tampering(image_path):
    """Main tampering detection router"""
    ela = error_level_analysis(image_path)
    meta = check_metadata(image_path)
    photo = photo_noise_analysis(image_path)

    return {
        **ela,
        **meta,
        **photo,
        'tamper_detected': bool(
            ela.get('ela_detected') or meta.get('metadata_edited') or photo.get('photo_inconsistent')
        ),
    }
