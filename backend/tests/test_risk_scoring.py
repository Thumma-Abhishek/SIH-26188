import os
import sys
import unittest
import json
from unittest.mock import patch

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from modules.risk_scorer import calculate_risk_score
from modules.face_matcher import verify_identity
from modules.tamper_detector import detect_tampering
from modules.validator import validate_document


def score(data, document_type, tampering=None):
    validation = validate_document(data, document_type)
    return calculate_risk_score(data, validation, tampering or {})


class RiskScoringTests(unittest.TestCase):
    def test_face_matcher_failure_is_uncertain(self):
        with patch('modules.face_matcher.DeepFace.verify', side_effect=RuntimeError('no face')):
            result = verify_identity('document.png', 'selfie.jpg')

        self.assertIsNone(result['match'])
        self.assertEqual(result['status'], 'error')

    def test_matching_face_with_clean_document_is_green(self):
        result = calculate_risk_score({}, {}, {}, {'match': True, 'status': 'matched'})

        self.assertEqual(result['score'], 0)
        self.assertEqual(result['level'], 'GREEN')
        self.assertEqual(result['breakdown']['face_penalty'], 0)

    def test_mismatching_face_with_clean_document_is_red(self):
        result = calculate_risk_score({}, {}, {}, {'match': False, 'status': 'mismatched'})

        self.assertEqual(result['score'], 75)
        self.assertEqual(result['level'], 'RED')
        self.assertEqual(result['breakdown']['face_penalty'], 75)

    def test_matching_face_with_tampered_document_is_green(self):
        result = calculate_risk_score({}, {}, {'ela_detected': True}, {'match': True, 'status': 'matched'})

        self.assertEqual(result['score'], 15)
        self.assertEqual(result['level'], 'GREEN')

    def test_mismatching_face_with_tampered_document_is_red(self):
        result = calculate_risk_score({}, {}, {'ela_detected': True}, {'match': False, 'status': 'mismatched'})

        self.assertEqual(result['score'], 90)
        self.assertEqual(result['level'], 'RED')

    def test_no_selfie_has_no_face_penalty(self):
        result = calculate_risk_score({}, {}, {})

        self.assertEqual(result['score'], 0)
        self.assertEqual(result['level'], 'GREEN')
        self.assertEqual(result['breakdown']['face_penalty'], 0)

    def test_face_detection_failure_is_uncertain_review(self):
        result = calculate_risk_score({}, {}, {}, {'match': None, 'status': 'error'})

        self.assertEqual(result['score'], 35)
        self.assertEqual(result['level'], 'YELLOW')
        self.assertEqual(result['breakdown']['face_penalty'], 35)
        self.assertIn('manual review', result['reasons'][0])

    def test_tamper_result_is_json_serializable(self):
        document = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
            'data', 'nepal', 'nepal_citizenship_clean_1.png',
        )
        result = detect_tampering(document)

        json.dumps(result)
        self.assertIsInstance(result['ela_detected'], bool)
        self.assertIsInstance(result['ela_ratio'], (int, float))
        self.assertIsInstance(result['photo_inconsistent'], bool)
        self.assertIsInstance(result['photo_noise_diff'], (int, float))

    def test_fake_nepal_district_is_red_without_tampering_signal(self):
        result = score(
            {'document_type': 'nepal_citizenship', 'district': 'District 88'},
            'nepal_citizenship',
        )

        self.assertEqual(result['score'], 75)
        self.assertEqual(result['level'], 'RED')
        self.assertEqual(result['breakdown']['validation_penalty'], 75)
        self.assertEqual(result['reasons'].count('Invalid document format'), 0)

    def test_valid_nepal_citizenship_is_clear(self):
        result = score({'district': 'Kathmandu'}, 'nepal_citizenship')

        self.assertEqual(result['score'], 0)
        self.assertEqual(result['level'], 'GREEN')

    def test_fake_indian_epic_is_red_without_tampering_signal(self):
        result = score(
            {'epic_number': 'XYZ123456', 'constituency': 'Fake Constituency 99 DEMO'},
            'indian_epic',
        )

        self.assertEqual(result['score'], 100)
        self.assertEqual(result['level'], 'RED')
        self.assertNotEqual(result['action'], 'CLEAR — Proceed')

    def test_valid_indian_epic_is_clear(self):
        result = score(
            {'epic_number': 'ABC1234567', 'constituency': 'Delhi Sadar'},
            'indian_epic',
        )

        self.assertEqual(result['score'], 0)
        self.assertEqual(result['level'], 'GREEN')

    def test_valid_bhutan_cid_is_clear(self):
        result = score(
            {'cid_number': '12345678901', 'dzongkhag': 'Thimphu'},
            'bhutan_cid',
        )

        self.assertEqual(result['score'], 0)
        self.assertEqual(result['level'], 'GREEN')

    def test_altered_bhutan_cid_requires_review(self):
        result = score(
            {'cid_number': '1234567890', 'dzongkhag': 'Thimphu'},
            'bhutan_cid',
        )

        self.assertEqual(result['score'], 40)
        self.assertEqual(result['level'], 'YELLOW')
        self.assertIn('Invalid document format', result['reasons'])
