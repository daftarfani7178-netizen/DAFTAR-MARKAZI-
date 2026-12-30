import copy
import importlib.util
from pathlib import Path
import unittest

root = Path(__file__).resolve().parents[3]
source = next(root.glob('6-*/FUD-CuplerThread-src/engine.py'))
spec = importlib.util.spec_from_file_location('coupler_thread_engine', source)
engine = importlib.util.module_from_spec(spec)
spec.loader.exec_module(engine)


def model(shape='TI', left=False, right=True):
    bars = [{'pts': [(0, 0), (10, 0)]}]
    couplers = []
    if left:
        bars.append({'pts': [(-10, 0), (0, 0)]})
        couplers.append({'x': 0, 'y': 0})
    if right:
        bars.append({'pts': [(10, 0), (20, 0)]})
        couplers.append({'x': 10, 'y': 0})
    return {'bubbles': [{'x': 5, 'y': 5, 'r': .42, 'attrs': {
        'PO': '1', 'DES1': 'T22', 'DES2': 'L=400cm', 'DES3': shape, 'N': '3', 'TN': '1'}}],
        'leaders': [{'tip': (5, 0), 'end': (5, 5)}], 'bars': bars,
        'couplers': couplers, 'inserts': []}


class ThreadEvidenceTests(unittest.TestCase):
    def analyze(self, data, **overrides):
        return engine.analyze(copy.deepcopy(data), dict(engine.CFG_DEFAULT, **overrides))

    def test_straight_one_connection_has_one_known_and_one_unknown(self):
        r = self.analyze(model())
        self.assertEqual(r['totals']['ends'], 3)
        self.assertEqual(r['totals']['thread_unknown'], 3)
        self.assertEqual(r['totals']['uncertain_pieces'], 3)
        self.assertEqual(r['totals']['couplers'], 3)
        self.assertEqual(r['thread_review'][0]['evidence'], ['unknown', 'connected'])

    def test_one_bend_one_connection(self):
        r = self.analyze(model('TL'))
        self.assertEqual((r['totals']['ends'], r['totals']['thread_unknown']), (3, 0))
        self.assertEqual((r['totals']['e1'], r['totals']['couplers']), (3, 3))

    def test_two_connections_and_no_assumption_on_unconnected_end(self):
        r = self.analyze(model(left=True))
        self.assertEqual((r['totals']['ends'], r['totals']['thread_unknown']), (6, 0))
        self.assertEqual(r['totals']['e2'], 3)
        r = self.analyze(model(right=False))
        self.assertEqual((r['totals']['ends'], r['totals']['thread_unknown']), (0, 6))
        self.assertEqual(r['totals']['e0'], 0)

    def test_one_sided_and_ambiguous_are_reviewed(self):
        data = model()
        data['bars'].pop()
        r = self.analyze(data)
        self.assertEqual((r['totals']['ends'], r['totals']['thread_unknown']), (0, 6))
        self.assertIn('one-sided', r['thread_review'][0]['evidence'])
        data = model()
        data['bars'].append({'pts': [(0, .1), (10, .1)]})
        r = self.analyze(data)
        self.assertEqual(r['thread_review'][0]['evidence'], ['ambiguous', 'ambiguous'])

    def test_conflicting_shape_and_duplicate_symbols_are_not_guessed(self):
        r = self.analyze(model('TL', left=True))
        self.assertEqual((r['totals']['ends'], r['totals']['thread_unknown']), (0, 6))
        self.assertEqual(r['thread_review'][0]['evidence'], ['shape-conflict', 'shape-conflict'])
        data = model()
        data['couplers'].append({'x': 10.05, 'y': 0})
        r = self.analyze(data)
        self.assertEqual(r['totals']['ends'], 0)
        self.assertIn('ambiguous', r['thread_review'][0]['evidence'])

    def test_two_meshes_and_retro_keep_coupler_count(self):
        r = self.analyze(model(), mesh=2, element='foundation_retro')
        self.assertEqual((r['totals']['pieces'], r['totals']['ends'], r['totals']['thread_unknown']), (6, 6, 6))
        self.assertEqual(r['totals']['couplers'], 6)
        self.assertEqual(r['totals']['pieces'], sum(r['totals'][k] for k in ('e0', 'e1', 'e2', 'uncertain_pieces')))

    def test_selected_scope_is_not_labelled_whole_drawing(self):
        data = model()
        data['scope'] = 'pick'
        r = self.analyze(data)
        self.assertEqual(r['thread_review'][0]['sheet'], 'محدوده انتخابی')
        self.assertEqual(r['sheets'][0]['name'], 'محدوده انتخابی')

    def test_leader_touch_near_parallel_bar_is_local_to_thread_count(self):
        data = model()
        data['bars'].append({'pts': [(1, .3), (9, .3)]})
        data['leaders'][0]['tip'] = (5, .001)
        result = self.analyze(data, element='foundation_retro')
        self.assertEqual(result['totals']['ends'], 3)
        self.assertEqual(result['totals']['thread_unknown'], 3)
        data['bars'].append({'pts': [(5, -1), (5, 1)]})
        self.assertEqual(self.analyze(data)['totals']['ends'], 0)
        data['bars'].pop()
        data['bars'][1]['pts'] = [(10, 0), (10, 5)]
        self.assertEqual(self.analyze(data)['totals']['ends'], 0)
        data['bars'][1]['pts'] = [(10, 0), (20, 0)]
        data['leaders'].append({'tip': (5, .3), 'end': (5, 5)})
        self.assertEqual(self.analyze(data)['totals']['ends'], 0)

    def test_closed_shape_without_any_candidate_symbol(self):
        data = model('TO45,85', right=False)
        data['bars'].append({'pts': [(0, .05), (10, .05)]})
        self.assertEqual(self.analyze(data)['totals']['thread_unknown'], 0)
        self.assertEqual(self.analyze(data, use_shape=False)['totals']['thread_unknown'], 6)
        data['couplers'].append({'x': 10, 'y': .05})
        self.assertEqual(self.analyze(data)['totals']['thread_unknown'], 6)

    def test_existing_coupler_modes_are_preserved(self):
        for left, right, symbol_count, old_end_count in (
                (False, True, 3, 2), (True, True, 6, 3), (False, False, 0, 0)):
            for method, expected in (('symbols', symbol_count), ('ends', old_end_count)):
                with self.subTest(left=left, right=right, method=method):
                    r = self.analyze(model(left=left, right=right), coupler_mode=method)
                    self.assertEqual(r['totals']['couplers'], expected)


if __name__ == '__main__':
    unittest.main()
