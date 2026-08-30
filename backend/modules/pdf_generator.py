"""
PDF Report Generator for SSB Document Screening
"""

from fpdf import FPDF
from datetime import datetime
import os
import tempfile
import unicodedata
from uuid import uuid4


def _pdf_safe_text(value):
    """Normalize text for fpdf2's built-in Latin-1 fonts."""
    text = str(value)
    for source, replacement in {
        '\u2014': '-', '\u2013': '-', '\u2018': "'", '\u2019': "'",
        '\u201c': '"', '\u201d': '"', '\u2022': '*', '\u26a0': 'Warning:',
        '\u26a1': 'Note:', '\u2705': 'PASS', '\u274c': 'FAIL',
    }.items():
        text = text.replace(source, replacement)
    return unicodedata.normalize('NFKD', text).encode('latin-1', 'replace').decode('latin-1')

class ComplianceReport(FPDF):
    def cell(self, *args, **kwargs):
        """Ensure dynamic OCR and validation values cannot break PDF output."""
        if len(args) >= 3:
            args = (*args[:2], _pdf_safe_text(args[2]), *args[3:])
        elif 'text' in kwargs:
            kwargs['text'] = _pdf_safe_text(kwargs['text'])
        elif 'txt' in kwargs:
            kwargs['txt'] = _pdf_safe_text(kwargs['txt'])
        return super().cell(*args, **kwargs)

    def multi_cell(self, *args, **kwargs):
        if len(args) >= 3:
            args = (*args[:2], _pdf_safe_text(args[2]), *args[3:])
        elif 'text' in kwargs:
            kwargs['text'] = _pdf_safe_text(kwargs['text'])
        elif 'txt' in kwargs:
            kwargs['txt'] = _pdf_safe_text(kwargs['txt'])
        return super().multi_cell(*args, **kwargs)

    def header(self):
        self.set_font('Helvetica', 'B', 16)
        self.cell(0, 10, 'SSB Document Screening Report', 0, 1, 'C')
        self.set_font('Helvetica', '', 10)
        self.cell(0, 6, f'Generated: {datetime.now().strftime("%d/%m/%Y %H:%M:%S")}', 0, 1, 'C')
        self.ln(5)
        self.line(10, self.get_y(), 200, self.get_y())
        self.ln(5)

    def footer(self):
        self.set_y(-15)
        self.set_font('Helvetica', 'I', 8)
        self.cell(0, 10, f'Page {self.page_no()} | SIH26188 Demo System', 0, 0, 'C')

    def add_section(self, title):
        self.set_font('Helvetica', 'B', 12)
        self.set_fill_color(230, 230, 230)
        self.cell(0, 10, title, 0, 1, 'L', fill=True)
        self.ln(2)

    def add_field(self, label, value, color=(0, 0, 0)):
        self.set_font('Helvetica', 'B', 11)
        self.cell(50, 8, f'{label}:', 0, 0)
        self.set_font('Helvetica', '', 11)
        self.set_text_color(*color)
        self.cell(0, 8, str(value), 0, 1)
        self.set_text_color(0, 0, 0)

    def add_violation(self, title, description):
        self.set_font('Helvetica', 'B', 11)
        self.set_text_color(200, 0, 0)
        self.cell(0, 8, f'⚠ {title}', 0, 1)
        self.set_text_color(0, 0, 0)
        self.set_font('Helvetica', '', 10)
        self.multi_cell(0, 6, description)
        self.ln(3)

    def add_warning(self, title, description):
        self.set_font('Helvetica', 'B', 11)
        self.set_text_color(200, 150, 0)
        self.cell(0, 8, f'⚡ {title}', 0, 1)
        self.set_text_color(0, 0, 0)
        self.set_font('Helvetica', '', 10)
        self.multi_cell(0, 6, description)
        self.ln(3)

def generate_report(data, validation, tampering, face, risk, doc_type, output_dir=None):
    """Generate PDF screening report"""
    pdf = ComplianceReport()
    pdf.add_page()

    # Risk Banner
    level = risk['level']
    colors = {'GREEN': (0, 150, 0), 'YELLOW': (200, 150, 0), 'RED': (200, 0, 0)}
    color = colors.get(level, (0, 0, 0))

    pdf.set_font('Helvetica', 'B', 14)
    pdf.set_text_color(*color)
    pdf.cell(0, 12, f"RISK LEVEL: {level} | SCORE: {risk['score']}/100", 0, 1, 'C')
    pdf.set_text_color(0, 0, 0)
    pdf.set_font('Helvetica', 'B', 11)
    pdf.cell(0, 8, f"Action: {risk['action']}", 0, 1, 'C')
    pdf.ln(5)

    # Document Info
    pdf.add_section('Document Information')
    pdf.add_field('Document Type', doc_type.upper().replace('_', ' '))
    for key, val in data.items():
        if val and key != 'document_type':
            pdf.add_field(key.replace('_', ' ').title(), val)
    pdf.ln(3)

    # Validation Results
    pdf.add_section('Validation Results')
    pdf.add_field('Format Valid', 'PASS' if validation['valid_format'] else 'FAIL',
                   color=(0, 150, 0) if validation['valid_format'] else (200, 0, 0))
    pdf.add_field('Dates Valid', 'PASS' if validation['valid_dates'] else 'FAIL',
                   color=(0, 150, 0) if validation['valid_dates'] else (200, 0, 0))
    pdf.add_field('District Valid', 'PASS' if validation['valid_district'] else 'FAIL',
                   color=(0, 150, 0) if validation['valid_district'] else (200, 0, 0))

    for err in validation.get('errors', []):
        pdf.add_violation('Validation Error', err)
    for warn in validation.get('warnings', []):
        pdf.add_warning('Warning', warn)

    # Tampering Analysis
    pdf.add_section('Tampering Analysis')
    pdf.add_field('ELA Detected', 'YES' if tampering.get('ela_detected') else 'NO',
                   color=(200, 0, 0) if tampering.get('ela_detected') else (0, 150, 0))
    pdf.add_field('Metadata Edited', 'YES' if tampering.get('metadata_edited') else 'NO',
                   color=(200, 0, 0) if tampering.get('metadata_edited') else (0, 150, 0))
    pdf.add_field('Photo Inconsistent', 'YES' if tampering.get('photo_inconsistent') else 'NO',
                   color=(200, 0, 0) if tampering.get('photo_inconsistent') else (0, 150, 0))

    if tampering.get('ela_detected'):
        pdf.add_violation('Digital Manipulation', 
            f'Error Level Analysis detected inconsistencies (ratio: {tampering.get("ela_ratio", 0)}). '
            'Regions of the image may have been edited or spliced.')
    if tampering.get('metadata_edited'):
        pdf.add_violation('Metadata Anomaly', 
            f'Image was edited using: {tampering.get("metadata_software", "unknown software")}. '
            'Original capture metadata has been altered.')

    # Face Verification
    if face:
        pdf.add_section('Face Verification')
        face_is_match = face.get('match') is True
        face_is_error = face.get('status') == 'error'
        face_result = 'MATCH' if face_is_match else 'UNAVAILABLE' if face_is_error else 'MISMATCH'
        face_color = (0, 150, 0) if face_is_match else (200, 150, 0) if face_is_error else (200, 0, 0)
        pdf.add_field('Match Result', face_result, color=face_color)
        pdf.add_field('Confidence', f"{face.get('confidence', 0) * 100:.1f}%")
        pdf.add_field('Model', face.get('model', 'Unknown'))
        if face_is_error:
            pdf.add_warning('Face Verification Unavailable',
                'The face verification service could not determine a match. Manual review is required.')
        elif not face_is_match:
            pdf.add_violation('Identity Mismatch', 
                'Live photo does not match document photo. Possible impersonation or photo replacement.')

    # Risk Breakdown
    pdf.add_section('Risk Score Breakdown')
    breakdown = risk.get('breakdown', {})
    pdf.add_field('Validation Penalty', f"{breakdown.get('validation_penalty', 0)} points")
    pdf.add_field('Tampering Penalty', f"{breakdown.get('tampering_penalty', 0)} points")
    pdf.add_field('Face Penalty', f"{breakdown.get('face_penalty', 0)} points")
    pdf.ln(5)

    pdf.set_font('Helvetica', 'I', 9)
    pdf.multi_cell(0, 5, 
        'Disclaimer: This is a demo system generated for SIH26188. '
        'Results are based on synthetic data and heuristic analysis. '
        'Final adjudication requires human verification.')

    output_dir = output_dir or tempfile.gettempdir()
    os.makedirs(output_dir, exist_ok=True)
    filename = f"report_{datetime.now().strftime('%Y%m%d_%H%M%S_%f')}_{uuid4().hex[:8]}.pdf"
    filepath = os.path.join(output_dir, filename)
    pdf.output(filepath)
    return filepath
