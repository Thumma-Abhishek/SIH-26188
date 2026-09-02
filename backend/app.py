"""
SIH26188 - SSB Document Verification System
Main Flask API
"""

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from werkzeug.utils import secure_filename
import os
import tempfile
import sqlite3
import time
from datetime import datetime
from uuid import uuid4

# Import modules
from modules.ocr_engine import extract_fields
from modules.validator import validate_document
from modules.tamper_detector import detect_tampering
from modules.face_matcher import verify_identity
from modules.risk_scorer import calculate_risk_score
from modules.pdf_generator import generate_report


app = Flask(__name__)
CORS(app)

# ============================================================
# CONFIGURATION
# ============================================================

UPLOAD_FOLDER = tempfile.gettempdir()

ALLOWED_EXTENSIONS = {
    'png',
    'jpg',
    'jpeg',
    'gif',
    'bmp',
    'tiff',
    'webp'
}

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB


# SQLite database
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_PATH = os.path.join(BASE_DIR, 'screenings.db')


# ============================================================
# RATE LIMITING
# ============================================================

# Maximum 5 screening requests per minute per IP
RATE_LIMIT = 5
RATE_WINDOW = 60

request_history = {}


def is_rate_limited(ip_address):
    """
    Return True if this IP has exceeded
    5 requests within the last 60 seconds.
    """

    current_time = time.time()

    # Get previous request timestamps
    timestamps = request_history.get(ip_address, [])

    # Keep only requests from the last 60 seconds
    timestamps = [
        timestamp
        for timestamp in timestamps
        if current_time - timestamp < RATE_WINDOW
    ]

    # Check limit
    if len(timestamps) >= RATE_LIMIT:
        request_history[ip_address] = timestamps
        return True

    # Record this request
    timestamps.append(current_time)
    request_history[ip_address] = timestamps

    return False


# ============================================================
# DATABASE
# ============================================================

def get_db_connection():
    """
    Create a connection to the SQLite database.
    """
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_database():
    """
    Create the screenings table if it doesn't exist.
    """

    connection = get_db_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS screenings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            document_type TEXT,
            risk_score REAL,
            risk_level TEXT,
            risk_action TEXT,
            validation_status TEXT,
            tampering_detected INTEGER,
            face_verified INTEGER,
            report_filename TEXT
        )
    """)

    connection.commit()
    connection.close()


# Initialize database when application starts
init_database()


# ============================================================
# HELPER FUNCTIONS
# ============================================================

def allowed_file(filename):
    return (
        '.' in filename
        and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS
    )


def get_validation_status(validation):
    """
    Convert validation result into a simple status
    that can be stored in the database.
    """

    if not isinstance(validation, dict):
        return 'UNKNOWN'

    # Try common fields used by the validator
    if validation.get('valid') is True:
        return 'VALID'

    if validation.get('valid') is False:
        return 'INVALID'

    if validation.get('status'):
        return str(validation['status']).upper()

    return 'UNKNOWN'


def get_tampering_status(tampering):
    """
    Convert tampering result into 0/1.
    """

    if not isinstance(tampering, dict):
        return 0

    # Check common possible field names
    if tampering.get('tampered') is True:
        return 1

    if tampering.get('is_tampered') is True:
        return 1

    if tampering.get('detected') is True:
        return 1

    return 0


def get_face_status(face_result):
    """
    Convert face verification result into 0/1.

    Returns:
        1 = verified
        0 = not verified / unavailable
    """

    if not isinstance(face_result, dict):
        return 0

    if face_result.get('verified') is True:
        return 1

    if face_result.get('match') is True:
        return 1

    return 0


def save_screening(
    timestamp,
    document_type,
    risk_score,
    risk_level,
    risk_action,
    validation,
    tampering,
    face_result,
    report_filename
):
    """
    Save one completed screening to SQLite.
    """

    connection = get_db_connection()

    connection.execute("""
        INSERT INTO screenings (
            timestamp,
            document_type,
            risk_score,
            risk_level,
            risk_action,
            validation_status,
            tampering_detected,
            face_verified,
            report_filename
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        timestamp,
        document_type,
        risk_score,
        risk_level,
        risk_action,
        get_validation_status(validation),
        get_tampering_status(tampering),
        get_face_status(face_result),
        report_filename
    ))

    connection.commit()
    connection.close()


# ============================================================
# HEALTH
# ============================================================

@app.route('/api/health', methods=['GET'])
def health_check():

    return jsonify({
        'status': 'ok',
        'service': 'SIH26188-SSB-Verifier',
        'timestamp': datetime.now().isoformat()
    })


# ============================================================
# MAIN SCREENING ENDPOINT
# ============================================================

@app.route('/api/screen', methods=['POST'])
def screen_document():
    """
    Main screening endpoint.

    Expects multipart/form-data:
      - document: image file
      - document_type: string
      - selfie: optional image file
    """

    # --------------------------------------------------------
    # RATE LIMIT
    # --------------------------------------------------------

    client_ip = request.remote_addr or 'unknown'

    if is_rate_limited(client_ip):
        return jsonify({
            'success': False,
            'error': 'Rate limit exceeded. Maximum 5 screening requests per minute.'
        }), 429

    # --------------------------------------------------------
    # CHECK DOCUMENT
    # --------------------------------------------------------

    if 'document' not in request.files:
        return jsonify({
            'error': 'No document file provided'
        }), 400

    doc_file = request.files['document']

    doc_type = request.form.get(
        'document_type',
        'unknown'
    )

    selfie_file = request.files.get('selfie')

    if doc_file.filename == '':
        return jsonify({
            'error': 'Empty document filename'
        }), 400

    if not allowed_file(doc_file.filename):
        return jsonify({
            'error': (
                'Invalid file type. Allowed: '
                'png, jpg, jpeg, gif, bmp, tiff, webp'
            )
        }), 400

    try:

        # ----------------------------------------------------
        # SAVE DOCUMENT
        # ----------------------------------------------------

        doc_filename = secure_filename(
            doc_file.filename
        )

        doc_path = os.path.join(
            app.config['UPLOAD_FOLDER'],
            (
                f"doc_"
                f"{datetime.now().strftime('%Y%m%d%H%M%S_%f')}_"
                f"{uuid4().hex[:8]}_"
                f"{doc_filename}"
            )
        )

        doc_file.save(doc_path)

        # ----------------------------------------------------
        # 1. OCR
        # ----------------------------------------------------

        extracted = extract_fields(
            doc_path,
            doc_type
        )

        # ----------------------------------------------------
        # 2. VALIDATION
        # ----------------------------------------------------

        validation = validate_document(
            extracted,
            doc_type
        )

        # ----------------------------------------------------
        # 3. TAMPERING DETECTION
        # ----------------------------------------------------

        tampering = detect_tampering(
            doc_path
        )

        # ----------------------------------------------------
        # 4. FACE VERIFICATION
        # ----------------------------------------------------

        face_result = None

        if (
            selfie_file
            and selfie_file.filename != ''
        ):

            if not allowed_file(
                selfie_file.filename
            ):
                return jsonify({
                    'error': (
                        'Invalid selfie file type. '
                        'Allowed: png, jpg, jpeg, gif, '
                        'bmp, tiff, webp'
                    )
                }), 400

            selfie_filename = secure_filename(
                selfie_file.filename
            )

            selfie_path = os.path.join(
                app.config['UPLOAD_FOLDER'],
                (
                    f"selfie_"
                    f"{datetime.now().strftime('%Y%m%d%H%M%S_%f')}_"
                    f"{uuid4().hex[:8]}_"
                    f"{selfie_filename}"
                )
            )

            selfie_file.save(
                selfie_path
            )

            face_result = verify_identity(
                doc_path,
                selfie_path
            )

        # ----------------------------------------------------
        # 5. RISK SCORE
        # ----------------------------------------------------

        risk = calculate_risk_score(
            extracted,
            validation,
            tampering,
            face_result
        )

        # ----------------------------------------------------
        # 6. GENERATE PDF REPORT
        # ----------------------------------------------------

        report_path = generate_report(
            extracted,
            validation,
            tampering,
            face_result,
            risk,
            doc_type
        )

        # ----------------------------------------------------
        # TIMESTAMP
        # ----------------------------------------------------

        screening_timestamp = datetime.now().isoformat()

        report_filename = os.path.basename(
            report_path
        )

        # ----------------------------------------------------
        # SAVE RESULT TO DATABASE
        # ----------------------------------------------------

        save_screening(
            timestamp=screening_timestamp,
            document_type=doc_type,
            risk_score=risk['score'],
            risk_level=risk['level'],
            risk_action=risk['action'],
            validation=validation,
            tampering=tampering,
            face_result=face_result,
            report_filename=report_filename
        )

        # ----------------------------------------------------
        # BUILD RESPONSE
        # ----------------------------------------------------

        response = {
            'success': True,
            'timestamp': screening_timestamp,
            'document_type': doc_type,

            'extracted_data': extracted,

            'validation': validation,

            'tampering': tampering,

            'face_verification': face_result,

            'risk_score': risk['score'],

            'risk_level': risk['level'],

            'risk_action': risk['action'],

            'risk_reasons': risk['reasons'],

            'risk_breakdown': risk.get(
                'breakdown',
                {}
            ),

            'report_url': (
                f"/api/report?path={report_filename}"
            )
        }

        return jsonify(response)

    except Exception as e:

        import traceback

        return jsonify({
            'success': False,
            'error': str(e),
            'traceback': traceback.format_exc()
        }), 500


# ============================================================
# PDF REPORT
# ============================================================

@app.route('/api/report', methods=['GET'])
def download_report():
    """Download generated PDF report"""

    report_name = request.args.get(
        'path',
        ''
    )

    if not report_name:
        return jsonify({
            'error': 'No report specified'
        }), 400

    report_path = os.path.join(
        tempfile.gettempdir(),
        report_name
    )

    if not os.path.exists(report_path):
        return jsonify({
            'error': 'Report not found'
        }), 404

    return send_file(
        report_path,
        as_attachment=True,
        download_name=report_name
    )


# ============================================================
# STATISTICS
# ============================================================

@app.route('/api/stats', methods=['GET'])
def get_stats():
    """
    Return real statistics from SQLite.
    """

    connection = get_db_connection()

    total = connection.execute("""
        SELECT COUNT(*) AS count
        FROM screenings
    """).fetchone()['count']

    forged = connection.execute("""
        SELECT COUNT(*) AS count
        FROM screenings
        WHERE risk_level = 'RED'
    """).fetchone()['count']

    suspicious = connection.execute("""
        SELECT COUNT(*) AS count
        FROM screenings
        WHERE risk_level = 'YELLOW'
    """).fetchone()['count']

    clear = connection.execute("""
        SELECT COUNT(*) AS count
        FROM screenings
        WHERE risk_level = 'GREEN'
    """).fetchone()['count']

    today = datetime.now().strftime(
        '%Y-%m-%d'
    )

    today_total = connection.execute("""
        SELECT COUNT(*) AS count
        FROM screenings
        WHERE timestamp LIKE ?
    """, (
        f'{today}%',
    )).fetchone()['count']

    today_forged = connection.execute("""
        SELECT COUNT(*) AS count
        FROM screenings
        WHERE timestamp LIKE ?
        AND risk_level = 'RED'
    """, (
        f'{today}%',
    )).fetchone()['count']

    today_suspicious = connection.execute("""
        SELECT COUNT(*) AS count
        FROM screenings
        WHERE timestamp LIKE ?
        AND risk_level = 'YELLOW'
    """, (
        f'{today}%',
    )).fetchone()['count']

    today_clear = connection.execute("""
        SELECT COUNT(*) AS count
        FROM screenings
        WHERE timestamp LIKE ?
        AND risk_level = 'GREEN'
    """, (
        f'{today}%',
    )).fetchone()['count']

    connection.close()

    return jsonify({
        'total_screened': total,
        'forged': forged,
        'suspicious': suspicious,
        'clear': clear,
        'today': {
            'total': today_total,
            'forged': today_forged,
            'suspicious': today_suspicious,
            'clear': today_clear
        }
    })


# ============================================================
# RECENT SCREENINGS
# ============================================================

@app.route('/api/recent', methods=['GET'])
def get_recent():
    """
    Return the 10 most recent screenings.
    """

    connection = get_db_connection()

    rows = connection.execute("""
        SELECT
            id,
            timestamp,
            document_type,
            risk_score,
            risk_level,
            risk_action
        FROM screenings
        ORDER BY id DESC
        LIMIT 10
    """).fetchall()

    connection.close()

    results = []

    for row in rows:

        # Convert ISO timestamp to HH:MM
        try:
            time_value = datetime.fromisoformat(
                row['timestamp']
            ).strftime('%H:%M')
        except Exception:
            time_value = row['timestamp']

        results.append({
            'id': row['id'],
            'time': time_value,
            'document': row['document_type'],
            'type': row['document_type'],
            'risk': row['risk_score'],
            'level': row['risk_level'],
            'action': row['risk_action']
        })

    return jsonify(results)


# ============================================================
# SCREENING HISTORY
# ============================================================

@app.route('/api/history', methods=['GET'])
def get_history():
    """
    Return paginated screening history.

    Example:
        /api/history?page=1&limit=10
    """

    # Get pagination parameters
    try:
        page = int(
            request.args.get(
                'page',
                1
            )
        )

        limit = int(
            request.args.get(
                'limit',
                10
            )
        )

    except ValueError:
        return jsonify({
            'error': 'page and limit must be integers'
        }), 400

    # Validate pagination
    if page < 1:
        return jsonify({
            'error': 'page must be greater than 0'
        }), 400

    if limit < 1 or limit > 100:
        return jsonify({
            'error': 'limit must be between 1 and 100'
        }), 400

    offset = (page - 1) * limit

    connection = get_db_connection()

    # Total number of records
    total = connection.execute("""
        SELECT COUNT(*) AS count
        FROM screenings
    """).fetchone()['count']

    # Requested page
    rows = connection.execute("""
        SELECT
            id,
            timestamp,
            document_type,
            risk_score,
            risk_level,
            risk_action,
            validation_status,
            tampering_detected,
            face_verified,
            report_filename
        FROM screenings
        ORDER BY id DESC
        LIMIT ? OFFSET ?
    """, (
        limit,
        offset
    )).fetchall()

    connection.close()

    history = []

    for row in rows:

        history.append({
            'id': row['id'],
            'timestamp': row['timestamp'],
            'document_type': row['document_type'],
            'risk_score': row['risk_score'],
            'risk_level': row['risk_level'],
            'risk_action': row['risk_action'],
            'validation_status': row['validation_status'],
            'tampering_detected': bool(
                row['tampering_detected']
            ),
            'face_verified': bool(
                row['face_verified']
            ),
            'report_filename': row['report_filename']
        })

    total_pages = (
        (total + limit - 1) // limit
        if total > 0
        else 0
    )

    return jsonify({
        'success': True,
        'page': page,
        'limit': limit,
        'total_records': total,
        'total_pages': total_pages,
        'data': history
    })


# ============================================================
# START SERVER
# ============================================================

if __name__ == '__main__':

    print("=" * 60)

    print(
        "SIH26188 SSB Document Verification System"
    )

    print(
        "Backend running at http://localhost:5001"
    )

    print("API Endpoints:")

    print(
        "  GET  /api/health"
    )

    print(
        "  POST /api/screen"
    )

    print(
        "  GET  /api/report?path=<filename>"
    )

    print(
        "  GET  /api/stats"
    )

    print(
        "  GET  /api/recent"
    )

    print(
        "  GET  /api/history?page=1&limit=10"
    )

    print("=" * 60)

    app.run(
        host='0.0.0.0',
        port=5001,
        debug=True
    )