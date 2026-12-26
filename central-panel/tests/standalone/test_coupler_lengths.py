import copy
import importlib.util
from pathlib import Path
import unittest

root = Path(__file__).resolve().parents[3]
source = next(root.glob('6-*/FUD-CuplerThread-src/engine.py'))
spec = importlib.util.spec_from_file_location('coupler_engine', source)
engine = importlib.util.module_from_spec(spec)
spec.loader.exec_module(engine)


class CouplerLengthTests(unittest.TestCase):
    def test_same_mark_different_lengths_and_missing_length(self):
        def bubble(length, count):
            return {'x': 0, 'y': 0, 'r': .42, 'attrs': {
                'PO': '1', 'DES1': 'T20', 'DES2': length,
                'DES3': 'TI', 'N': str(count), 'TN': '1'}}

        model = {'bubbles': [bubble('L=4000mm', 2), bubble('L=6000mm', 3)],
                 'bars': [], 'couplers': [], 'leaders': [], 'inserts': []}
        result = engine.analyze(copy.deepcopy(model), dict(engine.CFG_DEFAULT))
        self.assertEqual(result['totals']['pieces'], 5)
        self.assertEqual(result['totals']['length'], 26)
        self.assertEqual(engine.mark_length_display(result['marks'][0]), 'متفاوت')
        model['bubbles'].append(bubble('L=200yd', 1))
        result = engine.analyze(model, dict(engine.CFG_DEFAULT))
        self.assertEqual(result['totals']['length'], 26)
        self.assertEqual(engine.mark_length_display(result['marks'][0]), 'نامشخص')

    def test_explicit_units_and_legacy_centimetres(self):
        for text in ('L=4000mm', 'L=400cm', 'L=4m', 'L=400', 'L = ۴۰۰۰ mm'):
            with self.subTest(text=text):
                self.assertAlmostEqual(engine.len_of(text), 4.0)
        self.assertAlmostEqual(engine.len_of('L=4,06m'), 4.06)
        self.assertIsNone(engine.len_of('L=4000yd'))
        self.assertIsNone(engine.len_of('L='))

    def test_attribute_lengths_reach_real_analysis(self):
        cfg = dict(engine.CFG_DEFAULT)
        for text in ('L=4000mm', 'L=400cm', 'L=4m', 'L=400'):
            model = {
                'bubbles': [{'x': 0, 'y': 0, 'r': 0.42, 'attrs': {
                    'PO': '1', 'DES1': 'T20', 'DES2': text,
                    'DES3': 'TI', 'N': '3', 'TN': '1'}}],
                'bars': [], 'couplers': [], 'leaders': [], 'inserts': [],
            }
            with self.subTest(text=text):
                result = engine.analyze(copy.deepcopy(model), cfg)
                self.assertEqual(result['totals']['pieces'], 3)
                self.assertAlmostEqual(result['marks'][0]['len'], 4.0)
                self.assertAlmostEqual(result['totals']['length'], 12.0)


if __name__ == '__main__':
    unittest.main()
