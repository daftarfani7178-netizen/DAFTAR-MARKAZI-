import importlib.util
from pathlib import Path
import unittest

root = Path(__file__).resolve().parents[3]
path = next(root.glob('6-*/FUD-CuplerThread-src/office_theme.py'))
spec = importlib.util.spec_from_file_location('office_theme', path)
theme = importlib.util.module_from_spec(spec)
spec.loader.exec_module(theme)


def contrast(first, second):
    def luminance(value):
        channels = [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in channels]
        return sum(a * b for a, b in zip(linear, (.2126, .7152, .0722)))
    a, b = sorted((luminance(first), luminance(second)), reverse=True)
    return (a + .05) / (b + .05)


class ThemeTests(unittest.TestCase):
    def test_semantic_text_colors_are_readable_on_cards(self):
        for mode, background in [('light', '#ffffff'), ('dark', '#202226')]:
            for old in ('#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#7dd3fc'):
                with self.subTest(mode=mode, old=old):
                    self.assertGreaterEqual(contrast(theme.office_color(old, mode), background), 4.5)

    def test_standalone_style_is_unchanged(self):
        style = 'QWidget { color: #38bdf8; }'
        self.assertEqual(theme.office_style(style, None), style)
        self.assertEqual(theme.office_color('#38bdf8', None), '#38bdf8')

    def test_office_themes_use_consistent_surfaces(self):
        style = 'QTableWidget {background: rgba(12, 20, 32, 0.62);}'
        self.assertIn('#ffffff', theme.office_style(style, 'light'))
        self.assertIn('#202226', theme.office_style(style, 'dark'))


if __name__ == '__main__':
    unittest.main()
