"""Office colors for the original Qt stylesheet, without changing widget layout."""
import re


def office_color(color, theme):
    if theme not in ('light', 'dark'):
        return color
    colors = {
        '#38bdf8': ('#a5b4fc', '#4b5bd6'),
        '#a78bfa': ('#a5b4fc', '#4b5bd6'),
        '#34d399': ('#81d1a2', '#25754b'),
        '#fbbf24': ('#f0c271', '#8f5e0e'),
        '#f472b6': ('#9dbdf6', '#345c9f'),
        '#7dd3fc': ('#9dbdf6', '#345c9f'),
        '#f87171': ('#ff9b91', '#b23c30'),
        '#b9c7db': ('#a0a5af', '#6d6963'),
        '#8b9cb4': ('#a0a5af', '#6d6963'),
        '#a9b6cc': ('#a0a5af', '#6d6963'),
        '#e7eefb': ('#e8eaed', '#1d1c1a'),
    }
    pair = colors.get(str(color).lower())
    return pair[0 if theme == 'dark' else 1] if pair else color


def office_recolor(text, theme):
    return re.sub(r'#[a-fA-F0-9]{6}\b', lambda m: office_color(m.group(), theme), text)


def office_style(stylesheet, theme):
    light = theme == 'light'
    palette = {}
    groups = [
        ('#070b12', '#111214', '#fbfaf8'),
        ('#0f1724 #0c1420 #101a28 #121722 #0c111a #141a26 #121a26', '#202226', '#ffffff'),
        ('#161c29 #131d2c #1e2634 #141d2b', '#292b30', '#f4f3f0'),
        ('#1b2637 #2c3648 #2b3850 #1a2130 #212a37 #1f2b3d #2a3346', '#383b42', '#e9e7e2'),
        ('#e7eefb #dbe6f5', '#e8eaed', '#1d1c1a'),
        ('#8b9cb4 #a9b6cc #b9c7db #8b98ad #647084 #6f7f96 #566174', '#a0a5af', '#6d6963'),
        ('#0ea5e9 #0284c7', '#4b5bd6', '#4b5bd6'),
        ('#22d3ee #38bdf8 #7dd3fc #2f6f8f', '#a5b4fc', '#4b5bd6'),
        ('#16324a', '#303658', '#eef0ff'),
        ('#04121c', '#ffffff', '#ffffff'),
    ]
    for colors, dark, bright in groups:
        for color in colors.split():
            palette[color] = bright if light else dark
    if theme not in ('light', 'dark'):
        return stylesheet
    stylesheet = stylesheet.replace('font-family: "Segoe UI", "Tahoma", "Iranian Sans";',
                                    'font-family: "Vazirmatn", "Tahoma", "Segoe UI";')
    stylesheet = re.sub(r'#[a-fA-F0-9]{6}\b',
                        lambda match: palette.get(match.group().lower(), match.group()),
                        stylesheet)
    stylesheet = office_recolor(stylesheet, theme)
    surface, border, hover, focus = (
        ('#ffffff', '#dedbd5', '#aaa69f', '#4b5bd6') if light else
        ('#202226', '#383b42', '#707681', '#a5b4fc'))
    fields = ('QLineEdit', 'QComboBox', 'QSpinBox', 'QDoubleSpinBox')
    for state, color in (('', border), (':hover', hover), (':focus', focus)):
        selectors = ', '.join(field + state for field in fields)
        stylesheet += (f'\n{selectors} {{ background: {surface}; border: 1px solid {color}; '
                       'border-radius: 8px; }')
    stylesheet += """
    QSpinBox QLineEdit, QDoubleSpinBox QLineEdit {
        border: none; background: transparent; padding: 0; border-radius: 0;
    }
    QFrame#panel, QFrame#kpi, QFrame#strip { border-radius: 8px; }
    QPushButton, QLineEdit, QComboBox, QSpinBox, QDoubleSpinBox { border-radius: 6px; }
    QTableWidget { border-radius: 8px; }
    """
    table_bg = '#ffffff' if light else '#202226'
    table_alt = '#f4f3f0' if light else '#292b30'
    stylesheet += f'\nQTableWidget {{ background: {table_bg}; alternate-background-color: {table_alt}; }}'
    if light:
        stylesheet = stylesheet.replace('rgba(12, 20, 32, 0.62)', '#ffffff')
        stylesheet = stylesheet.replace('rgba(16, 25, 39, 0.50)', '#f4f3f0')
        stylesheet = stylesheet.replace('rgba(12, 20, 32, 0.55)', '#ffffff')
        stylesheet += '\nQListWidget::item:selected, QPushButton#cascLeaf:hover {color:#1d1c1a;}'
    else:
        stylesheet = stylesheet.replace('rgba(12, 20, 32, 0.62)', '#202226')
        stylesheet = stylesheet.replace('rgba(16, 25, 39, 0.50)', '#292b30')
        stylesheet = stylesheet.replace('rgba(12, 20, 32, 0.55)', '#202226')
    return stylesheet
