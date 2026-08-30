"""
Module 2: Document Validation Engine
Validates extracted fields against known rules for Nepal, Bhutan, India
"""

import re
from datetime import datetime, timedelta

# ========== NEPAL ==========
# Nepal has 77 districts (as of 2015 constitution)
VALID_NEPAL_DISTRICTS = set([
    "Taplejung", "Panchthar", "Ilam", "Jhapa", "Morang", "Sunsari", "Dhankuta", "Terhathum",
    "Sankhuwasabha", "Bhojpur", "Solukhumbu", "Khotang", "Okhaldhunga", "Udayapur", "Saptari",
    "Siraha", "Dhanusa", "Mahottari", "Sarlahi", "Sindhuli", "Ramechhap", "Dolakha", "Sindhupalchok",
    "Kavrepalanchok", "Lalitpur", "Kathmandu", "Bhaktapur", "Makwanpur", "Chitwan", "Nuwakot",
    "Rasuwa", "Dhading", "Gorkha", "Lamjung", "Tanahun", "Syangja", "Kaski", "Manang", "Mustang",
    "Myagdi", "Parbat", "Baglung", "Gulmi", "Palpa", "Nawalpur", "Rupandehi", "Kapilvastu",
    "Arghakhanchi", "Pyuthan", "Rolpa", "Eastern Rukum", "Banke", "Bardiya", "Surkhet", "Dailekh",
    "Jajarkot", "Dolpa", "Jumla", "Kalikot", "Mugu", "Humla", "Western Rukum", "Salyan", "Dang",
    "Banke", "Bardiya", "Kailali", "Kanchanpur", "Dadeldhura", "Baitadi", "Darchula", "Doti",
    "Achham", "Bajura", "Bajhang", "Dipayal Silgadhi", "Bhimdatta", "Waling", "Jaya Prithvi",
    "Malangwa", "Gaur", "Lahan", "Rajbiraj", "Siraha", "Inaruwa", "Dharan", "Itahari", "Birtamod",
    "Damak", "Bhadrapur", "Mechinagar", "Khandbari", "Bhojpur", "Phidim", "Myanglung",
    "Laligurans", "Kathmandu", "Lalitpur", "Bhaktapur", "Kirtipur", "Madhyapur Thimi",
    "Kageshwori Manohara", "Karyabinayak", "Shankharapur", "Nagarjun", "Dakshinkali",
    "Budhanilkantha", "Gokarneshwor", "Chandragiri", "Tokha", "Tarakeshwor", "Kageshwori",
    # Common aliases and major ones for demo
    "Kathmandu", "Bhaktapur", "Lalitpur", "Pokhara", "Birgunj", "Nepalgunj", "Dharan",
    "Bharatpur", "Janakpur", "Hetauda", "Butwal", "Dhangadhi", "Itahari", "Dharan",
])

# ========== BHUTAN ==========
# Bhutan has 20 dzongkhags
VALID_BHUTAN_DZONGKHAGS = set([
    "Bumthang", "Chukha", "Dagana", "Gasa", "Haa", "Lhuntse", "Mongar", "Paro",
    "Pema Gatshel", "Punakha", "Samdrup Jongkhar", "Samtse", "Sarpang", "Thimphu",
    "Trashigang", "Trashiyangtse", "Trongsa", "Tsirang", "Wangdue Phodrang", "Zhemgang",
    # Common aliases
    "Thimphu", "Paro", "Punakha", "Wangdue", "Trashigang", "Mongar", "Samtse",
    "Chukha", "Sarpang", "Tsirang", "Dagana", "Trongsa", "Bumthang", "Zhemgang",
    "Lhuntse", "Gasa", "Haa", "Pema Gatshel", "Samdrup Jongkhar", "Trashiyangtse",
])

# ========== INDIA ==========
# Major constituency codes for demo (50 major ones)
VALID_CONSTITUENCIES = set([
    "Delhi Sadar", "Mumbai South", "Mumbai North", "Bangalore North", "Bangalore South",
    "Chennai Central", "Chennai North", "Kolkata East", "Kolkata South", "Hyderabad",
    "Secunderabad", "Pune", "Ahmedabad East", "Ahmedabad West", "Surat", "Jaipur",
    "Jaipur Rural", "Lucknow", "Kanpur", "Varanasi", "Allahabad", "Patna Sahib",
    "Patna", "Ranchi", "Jamshedpur", "Bhubaneswar", "Cuttack", "Bhopal", "Indore",
    "Gwalior", "Chandigarh", "Ludhiana", "Amritsar", "Jalandhar", "Shimla", "Mandi",
    "Dehradun", "Haridwar", "Nainital", "Raipur", "Bilaspur", "Bhubaneswar", "Puri",
    "Guwahati", "Dispur", "Shillong", "Aizawl", "Imphal", "Kohima", "Itanagar",
    "Gangtok", "Panaji", "Thiruvananthapuram", "Kochi", "Kozhikode", "Thrissur",
    "Madurai", "Coimbatore", "Salem", "Tiruchirappalli", "Vellore", "Visakhapatnam",
    "Vijayawada", "Guntur", "Nellore", "Tirupati", "Rajahmundry", "Warangal",
    "Karimnagar", "Nizamabad", "Mahbubnagar", "Khammam", "Nalgonda", "Medak",
    "Malkajgiri", "Secunderabad", "Hyderabad", "Chevella", "Mahbubabad", "Khammam",
])

# Mock blacklist database
BLACKLISTED_DOCS = set([
    "J1234567",
    "5555-12345678",
    "12345678901",
    "ABC7654321",
])

def validate_mrz_checksum(mrz_line):
    """Validate an MRZ field/value and its trailing checksum digit using the ICAO 9303 algorithm."""
    if not mrz_line or not isinstance(mrz_line, str):
        return {
            'valid': False,
            'message': 'MRZ value is empty or not a string',
            'computed_checksum': None,
            'provided_checksum': None,
        }

    normalized = mrz_line.strip().upper()
    if len(normalized) < 2:
        return {
            'valid': False,
            'message': 'MRZ value is too short to contain a checksum digit',
            'computed_checksum': None,
            'provided_checksum': None,
        }

    check_char = normalized[-1]
    content = normalized[:-1]

    if not check_char.isdigit():
        return {
            'valid': False,
            'message': 'MRZ checksum digit is missing or invalid',
            'computed_checksum': None,
            'provided_checksum': check_char,
        }

    def char_value(ch):
        if ch.isdigit():
            return int(ch)
        if ch == '<':
            return 0
        if 'A' <= ch <= 'Z':
            return ord(ch) - ord('A') + 10
        return None

    total = 0
    weights = [7, 3, 1]
    for index, ch in enumerate(content):
        value = char_value(ch)
        if value is None:
            return {
                'valid': False,
                'message': f"MRZ contains unsupported character '{ch}'",
                'computed_checksum': None,
                'provided_checksum': int(check_char),
            }
        weight = weights[index % len(weights)]
        total += value * weight

    computed = total % 10
    provided = int(check_char)

    valid = computed == provided
    return {
        'valid': valid,
        'message': 'MRZ checksum is valid' if valid else 'MRZ checksum is invalid',
        'computed_checksum': computed,
        'provided_checksum': provided,
    }


def validate_nepal_citizenship(data):
    """Validate Nepalese Citizenship Certificate"""
    errors = []
    warnings = []

    # District check
    district = data.get('district', '')
    if district:
        if district not in VALID_NEPAL_DISTRICTS:
            errors.append(f"District '{district}' does not exist in Nepal (valid: 1-77)")
    else:
        warnings.append("District not extracted")

    # Citizenship number format
    cid = data.get('citizenship_no', '')
    if cid:
        if not re.match(r'^\d{4}-\d{8}$', cid):
            warnings.append(f"Citizenship number '{cid}' has unusual format")

    # DOB logic
    dob_str = data.get('dob', '')
    if dob_str:
        try:
            dob = datetime.strptime(dob_str, "%d/%m/%Y")
            age = (datetime.now() - dob).days / 365.25
            if age < 16:
                warnings.append("Holder appears under 16 years old")
            if age > 100:
                warnings.append("Holder appears over 100 years old — verify")
        except:
            warnings.append("Could not parse date of birth")

    return {
        'valid_format': len(errors) == 0,
        'valid_dates': len([e for e in errors if 'date' in e.lower()]) == 0,
        'valid_district': district in VALID_NEPAL_DISTRICTS,
        'district_validation_is_definitive': bool(
            district and district not in VALID_NEPAL_DISTRICTS
        ),
        'errors': errors,
        'warnings': warnings,
    }

def validate_bhutan_cid(data):
    """Validate Bhutanese CID"""
    errors = []
    warnings = []

    # CID must be 11 digits
    cid = data.get('cid_number', '')
    if cid:
        if len(cid) != 11 or not cid.isdigit():
            errors.append(f"CID must be exactly 11 digits, got '{cid}' ({len(cid)} digits)")
    else:
        warnings.append("CID number not extracted")

    # Dzongkhag check
    dzong = data.get('dzongkhag', '')
    if dzong:
        if dzong not in VALID_BHUTAN_DZONGKHAGS:
            errors.append(f"Dzongkhag '{dzong}' is not a valid Bhutanese district")
    else:
        warnings.append("Dzongkhag not extracted")

    # Date of issue
    doi_str = data.get('date_of_issue', '')
    if doi_str:
        try:
            doi = datetime.strptime(doi_str, "%d/%m/%Y")
            if doi.year < 1985:
                errors.append("CID issued before 1985 — Bhutan CID system started in 1985")
            if doi > datetime.now():
                errors.append("Date of issue is in the future")
        except:
            warnings.append("Could not parse date of issue")

    return {
        'valid_format': len(errors) == 0,
        'valid_dates': len([e for e in errors if 'date' in e.lower()]) == 0,
        'valid_district': dzong in VALID_BHUTAN_DZONGKHAGS,
        'district_validation_is_definitive': bool(
            dzong and dzong not in VALID_BHUTAN_DZONGKHAGS
        ),
        'errors': errors,
        'warnings': warnings,
    }

def validate_indian_epic(data):
    """Validate Indian Voter ID (EPIC)"""
    errors = []
    warnings = []

    # EPIC format: 3 letters + 7 digits (most states)
    epic = data.get('epic_number', '')
    if epic:
        if not re.match(r'^[A-Z]{3}\d{7}$', epic):
            errors.append(f"EPIC '{epic}' does not match standard format (ABC1234567)")
    else:
        warnings.append("EPIC number not extracted")

    # Constituency check
    const = data.get('constituency', '')
    if const:
        if const not in VALID_CONSTITUENCIES:
            warnings.append(f"Constituency '{const}' not in known database (using demo subset)")
    else:
        warnings.append("Constituency not extracted")

    return {
        'valid_format': len(errors) == 0,
        'valid_dates': True,
        'valid_district': const in VALID_CONSTITUENCIES,
        # This list is intentionally a demo subset, so an unknown Indian
        # constituency alone is a review signal rather than proof of fraud.
        'district_validation_is_definitive': False,
        'errors': errors,
        'warnings': warnings,
    }

def validate_passport(data):
    """Validate Indian/Foreign Passport"""
    errors = []
    warnings = []

    # Passport number format: Letter + 7-8 digits
    pno = data.get('passport_number', '')
    if pno:
        if not re.match(r'^[A-Z]\d{7,8}$', str(pno)):
            warnings.append(f"Passport number '{pno}' has unusual format")
    else:
        warnings.append("Passport number not extracted")

    # Expiry check
    expiry = data.get('expiry', '')
    if expiry:
        try:
            # MRZ format: YYMMDD
            if len(str(expiry)) == 6 and str(expiry).isdigit():
                yy = int(str(expiry)[:2])
                mm = int(str(expiry)[2:4])
                dd = int(str(expiry)[4:6])
                # Handle century
                year = 2000 + yy if yy < 50 else 1900 + yy
                exp_date = datetime(year, mm, dd)
                if exp_date < datetime.now():
                    errors.append(f"Passport expired on {exp_date.strftime('%d/%m/%Y')}")
            else:
                warnings.append("Could not parse expiry date format")
        except Exception as e:
            warnings.append(f"Expiry date parsing error: {e}")

    # Nationality
    nat = data.get('nationality', '')
    if nat and nat not in ('IND', 'USA', 'GBR', 'CAN', 'AUS', 'PAK', 'BGD', 'LKA', 'NPL', 'BTN'):
        warnings.append(f"Unusual nationality code: {nat}")

    # Blacklist check
    if pno and str(pno).upper() in BLACKLISTED_DOCS:
        errors.append(f"Passport {pno} is BLACKLISTED")

    return {
        'valid_format': len(errors) == 0,
        'valid_dates': len([e for e in errors if 'expired' in e.lower()]) == 0,
        'valid_district': True,
        'errors': errors,
        'warnings': warnings,
    }

def validate_document(data, doc_type):
    """Main validation router"""
    if doc_type == 'nepal_citizenship':
        return validate_nepal_citizenship(data)
    elif doc_type == 'bhutan_cid':
        return validate_bhutan_cid(data)
    elif doc_type == 'indian_epic':
        return validate_indian_epic(data)
    elif doc_type in ('indian_passport', 'foreign_passport'):
        return validate_passport(data)
    else:
        return {
            'valid_format': False,
            'valid_dates': False,
            'valid_district': False,
            'district_validation_is_definitive': True,
            'errors': [f"Unknown document type: {doc_type}"],
            'warnings': [],
        }
