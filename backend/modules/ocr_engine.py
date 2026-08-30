"""
Module 1: OCR Extraction Engine
Supports Tesseract (primary) and EasyOCR (fallback)
Extracts structured fields from Nepal/Bhutan/India documents
"""

import re
from difflib import SequenceMatcher
import pytesseract
from PIL import Image
import easyocr
import cv2
import numpy as np

from modules.constants import VALID_NEPAL_DISTRICTS

# Initialize EasyOCR reader (lazy load on first use)
_easyocr_reader = None

def get_easyocr_reader():
    global _easyocr_reader
    if _easyocr_reader is None:
        _easyocr_reader = easyocr.Reader(['en'], gpu=False)
    return _easyocr_reader

def preprocess_image(image_path):
    """Preprocess image for better OCR"""
    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Could not load image: {image_path}")

    # Convert to grayscale
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Denoise
    denoised = cv2.fastNlMeansDenoising(gray, None, 10, 7, 21)

    # Adaptive threshold for contrast
    binary = cv2.adaptiveThreshold(denoised, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                    cv2.THRESH_BINARY, 11, 2)
    return binary

def extract_text_tesseract(image_path, preprocess=True):
    """Extract text using Tesseract"""
    if preprocess:
        img = preprocess_image(image_path)
        img_pil = Image.fromarray(img)
    else:
        img_pil = Image.open(image_path)

    text = pytesseract.image_to_string(img_pil, lang='eng')
    return text

def extract_text_easyocr(image_path):
    """Extract text using EasyOCR (better for scene text/blurry images)"""
    reader = get_easyocr_reader()
    results = reader.readtext(image_path, detail=0)
    return "\n".join(results)

def extract_text(image_path, use_easyocr=False):
    """Extract text with fallback"""
    try:
        if use_easyocr:
            return extract_text_easyocr(image_path)
        text = extract_text_tesseract(image_path)
        # If Tesseract returns almost nothing, fallback to EasyOCR
        if len(text.strip()) < 20:
            print("[OCR] Tesseract returned minimal text, trying EasyOCR...")
            text = extract_text_easyocr(image_path)
        return text
    except Exception as e:
        print(f"[OCR] Error with Tesseract: {e}, falling back to EasyOCR")
        return extract_text_easyocr(image_path)

def extract_pattern(text, pattern, group=1, default=""):
    """Extract regex pattern from text"""
    match = re.search(pattern, text, re.IGNORECASE)
    return match.group(group) if match else default


def normalize_nepal_district_name(raw_name):
    """
    Correct common OCR mistakes in Nepal district names while keeping
    unrelated text unchanged.
    """
    if not raw_name:
        return raw_name

    cleaned = re.sub(r"\s+", " ", raw_name.strip())
    if not cleaned:
        return cleaned

    if cleaned in VALID_NEPAL_DISTRICTS:
        return cleaned

    cleaned_key = re.sub(r"[^a-z]", "", cleaned.lower())
    if not cleaned_key:
        return cleaned

    best_match = None
    best_score = 0.0

    for district in VALID_NEPAL_DISTRICTS:
        district_key = re.sub(r"[^a-z]", "", district.lower())
        score = SequenceMatcher(None, cleaned_key, district_key).ratio()
        if score > best_score:
            best_score = score
            best_match = district

    # Conservative threshold so only obviously similar OCR mistakes are corrected.
    if best_match and best_score >= 0.90 and len(cleaned_key) >= 4:
        return best_match

    return cleaned

# ==================== DOCUMENT-SPECIFIC PARSERS ====================

def parse_nepalese_citizenship(text):
    """Parse Nepalese Citizenship Certificate fields safely."""

    def extract_field(label_pattern):
        """
        Extract the value belonging to a field label.

        The value is restricted to the same OCR line so that
        one field does not accidentally consume the next field.
        """

        pattern = (
            rf'{label_pattern}[.:]?\s*'
            rf'([A-Za-z0-9][A-Za-z0-9 /.-]*?)'
            rf'(?=\s+(?:Citizenship No|Name|District|Date of Birth|'
            rf"Father['’]?s? Name|Issued Date|Authorized Sign)|$)"
        )

        match = re.search(
            pattern,
            text,
            re.IGNORECASE | re.MULTILINE
        )

        if match:
            return re.sub(
                r'\s+',
                ' ',
                match.group(1).strip()
            )

        return ""

    district_name = extract_field(r'District')
    name = extract_field(r'Name')
    father_name = extract_field(r"Father['’]?s? Name")

    return {
        'document_type': 'nepal_citizenship',

        'citizenship_no': extract_pattern(
            text,
            r'Citizenship No[.:]?\s*(\d{4}-\d{8})'
        ),

        'name': name,

        'district': normalize_nepal_district_name(
            district_name
        ),

        'dob': extract_pattern(
            text,
            r'Date of Birth[.:]?\s*(\d{2}/\d{2}/\d{4})'
        ),

        'father_name': father_name,
    }

def parse_bhutanese_cid(text):
    """Parse Bhutanese CID fields"""

    # OCR may produce text such as:
    # "CID Number: El 58180181741 MEN"
    # So allow the word "Number" and ignore non-digit OCR noise.

    cid_number = extract_pattern(
        text,
        r'CID\s*(?:Number|No)?\s*[:.]?\s*[^\d]*(\d{10,11})'
    )

    name = extract_pattern(
        text,
        r'Name\s*[:.]?\s*([A-Za-z]+(?:\s+[A-Za-z]+)?)'
    ).strip()

    dzongkhag = extract_pattern(
        text,
        r'Dzongkhag\s*[:.]?\s*([A-Za-z]+)'
    ).strip()

    date_of_issue = extract_pattern(
        text,
        r'Date of Issue\s*[:.]?\s*(\d{1,2}/\d{1,2}/\d{4})'
    )

    return {
        'document_type': 'bhutan_cid',
        'cid_number': cid_number,
        'name': name,
        'dzongkhag': dzongkhag,
        'date_of_issue': date_of_issue,
    }

def parse_indian_epic(text):
    """Parse Indian Voter ID (EPIC) fields"""
    epic = extract_pattern(text, r'([A-Z]{3}\d{7})')
    if not epic:
        epic = extract_pattern(text, r'([A-Z]{2}\d{8})')  # Some states use 2+8

    return {
        'document_type': 'indian_epic',
        'epic_number': epic,
        'name': extract_pattern(text, r'Name[.:]?\s*([A-Za-z\s]+)').strip(),
        'constituency': extract_pattern(text, r'Constituency[.:]?\s*([A-Za-z\s\d]+)').strip(),
        'dob': extract_pattern(text, r'Date of Birth[.:]?\s*(\d{2}/\d{2}/\d{4})'),
    }

def parse_passport_mrz(image_path):
    """Parse passport MRZ using PassportEye"""
    try:
        from passporteye import read_mrz
        mrz = read_mrz(image_path)
        if mrz:
            return {
                'document_type': 'passport',
                'passport_number': mrz.number,
                'surname': mrz.surname,
                'given_names': mrz.names,
                'nationality': mrz.nationality,
                'dob': mrz.date_of_birth,
                'expiry': mrz.expiration_date,
                'sex': mrz.sex,
                'mrz_type': mrz.type,
            }
    except Exception as e:
        print(f"[MRZ] PassportEye error: {e}")
    return None

def parse_passport_text(text):
    """Fallback passport parser using regex"""
    return {
        'document_type': 'passport',
        'passport_number': extract_pattern(text, r'Passport No[.:]?\s*([A-Z]\d{7,8})'),
        'surname': extract_pattern(text, r'Surname[.:]?\s*([A-Za-z\s]+)').strip(),
        'given_names': extract_pattern(text, r'Given Names?[.:]?\s*([A-Za-z\s]+)').strip(),
        'nationality': extract_pattern(text, r'Nationality[.:]?\s*([A-Z]{3})'),
        'dob': extract_pattern(text, r'Date of Birth[.:]?\s*(\d{6})'),
        'expiry': extract_pattern(text, r'Date of Expiry[.:]?\s*(\d{6})'),
        'sex': extract_pattern(text, r'Sex[.:]?\s*([MF])'),
    }

def extract_fields(image_path, doc_type):
    """Main extraction router"""
    text = extract_text(image_path)

    if doc_type == 'nepal_citizenship':
        return parse_nepalese_citizenship(text)
    elif doc_type == 'bhutan_cid':
        return parse_bhutanese_cid(text)
    elif doc_type == 'indian_epic':
        return parse_indian_epic(text)
    elif doc_type in ('indian_passport', 'foreign_passport'):
        # Try MRZ first, fallback to text
        mrz_data = parse_passport_mrz(image_path)
        if mrz_data:
            return mrz_data
        return parse_passport_text(text)
    else:
        return {'document_type': doc_type, 'raw_text': text}

if __name__ == "__main__":
    # Quick test
    import sys
    if len(sys.argv) > 1:
        print(extract_text(sys.argv[1]))
