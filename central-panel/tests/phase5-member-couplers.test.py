import importlib.util
import unittest
from pathlib import Path

path = Path(__file__).resolve().parents[2] / '6-کوپلر/FUD-CuplerThread-src/member_couplers.py'
spec = importlib.util.spec_from_file_location('member_couplers', path)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class MemberCouplersTest(unittest.TestCase):
    def test_mixed_pair_review(self):
        sources = ['attribute', 'text', 'attribute', 'text', 'text']
        records = [(4, 22)] * 4 + [(3, 22)]
        calls = []
        def review(a, b, row):
            calls.append((a, b))
            return b == 0
        result = m.shared_representations(sources, records, review)
        self.assertEqual(calls, [(1, 0), (3, 2)])
        self.assertEqual(m.combine(result), (15, 22))
        self.assertIsNone(m.shared_representations(sources, records, lambda *_: None))

    def test_equal_diameters_and_unmatched(self):
        result = m.match_members([m.parse_text('20Ø28')], [m.parse_text('16%%c28')])
        self.assertEqual((result['count'], result['kind'], result['first_unmatched'], result['second_unmatched']), (16, 'میانی', 4, 0))

    def test_reducer_and_attributes(self):
        first = m.parse_attributes({'N': '۳۰', 'DES1': 'T32'})
        second = m.parse_attributes({'N': '30', 'DES1': 'T28'})
        result = m.match_members([first], [second])
        self.assertEqual((result['count'], result['kind'], result['first_size'], result['second_size']), (30, 'تبدیلی', 32, 28))

    def test_ambiguous_and_missing_values_are_rejected(self):
        for value in ('T28', '20Ø28 + 12Ø22', '2x20T28', '20T28@10', '0T28', 'T20T28'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                m.parse_text(value)
        with self.assertRaises(ValueError):
            m.parse_attributes({'DES1': 'T28'})
        self.assertEqual(m.parse_attributes({'DES1': 'T25', 'N1': '20', 'N2': '1', 'N3': '1'}), (20, 25))
        with self.assertRaises(ValueError):
            m.parse_attributes({'DES1': '20T25', 'N1': '10'})
        with self.assertRaises(ValueError):
            m.match_members([(10, 20), (10, 22)], [(20, 20)])


if __name__ == '__main__':
    unittest.main()
