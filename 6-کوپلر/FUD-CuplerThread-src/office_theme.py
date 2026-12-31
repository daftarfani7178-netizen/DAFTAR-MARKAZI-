"""Office colors for the original Qt stylesheet, without changing widget layout."""
import re


def office_color(color, theme):
    if theme not in ('light', 'dark'):
        return color
    colors = {
        '#38bdf8': ('#91c6ff', '#145cce'),
        '#a78bfa': ('#91c6ff', '#145cce'),
        '#34d399': ('#81d1a2', '#25754b'),
        '#fbbf24': ('#f0c271', '#8f5e0e'),
        '#f472b6': ('#9dbdf6', '#345c9f'),
        '#7dd3fc': ('#9dbdf6', '#345c9f'),
        '#f87171': ('#ff9b91', '#b23c30'),
        '#b9c7db': ('#b4c3de', '#536380'),
        '#8b9cb4': ('#b4c3de', '#536380'),
        '#a9b6cc': ('#b4c3de', '#536380'),
        '#e7eefb': ('#f1f6ff', '#152342'),
    }
    pair = colors.get(str(color).lower())
    return pair[0 if theme == 'dark' else 1] if pair else color


def office_recolor(text, theme):
    return re.sub(r'#[a-fA-F0-9]{6}\b', lambda m: office_color(m.group(), theme), text)


def office_style(stylesheet, theme, brand=None, finish='ambient'):
    light = theme == 'light'
    palette = {}
    groups = [
        ('#070b12', '#0c1225', '#eff3fb'),
        ('#0f1724 #0c1420 #101a28 #121722 #0c111a #141a26 #121a26', '#18233e', '#ffffff'),
        ('#161c29 #131d2c #1e2634 #141d2b', '#21304d', '#f8faff'),
        ('#1b2637 #2c3648 #2b3850 #1a2130 #212a37 #1f2b3d #2a3346', '#394967', '#ccd7eb'),
        ('#e7eefb #dbe6f5', '#f1f6ff', '#152342'),
        ('#8b9cb4 #a9b6cc #b9c7db #8b98ad #647084 #6f7f96 #566174', '#b4c3de', '#536380'),
        ('#0ea5e9 #0284c7', '#145cce', '#145cce'),
        ('#22d3ee #38bdf8 #7dd3fc #2f6f8f', '#91c6ff', '#145cce'),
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
        ('#ffffff', '#dedbd5', '#aaa69f', '#145cce') if light else
        ('#18233e', '#394967', '#707681', '#91c6ff'))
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
    table_bg = '#ffffff' if light else '#18233e'
    table_alt = '#f8faff' if light else '#21304d'
    stylesheet += f'\nQTableWidget {{ background: {table_bg}; alternate-background-color: {table_alt}; }}'
    if light:
        stylesheet = stylesheet.replace('rgba(12, 20, 32, 0.62)', '#ffffff')
        stylesheet = stylesheet.replace('rgba(16, 25, 39, 0.50)', '#f8faff')
        stylesheet = stylesheet.replace('rgba(12, 20, 32, 0.55)', '#ffffff')
        stylesheet += '\nQListWidget::item:selected, QPushButton#cascLeaf:hover {color:#152342;}'
    else:
        stylesheet = stylesheet.replace('rgba(12, 20, 32, 0.62)', '#18233e')
        stylesheet = stylesheet.replace('rgba(16, 25, 39, 0.50)', '#21304d')
        stylesheet = stylesheet.replace('rgba(12, 20, 32, 0.55)', '#18233e')
    edge, field, accent = ('#788cac', '#fbfdff', '#1559bc') if light else ('#778eb4', '#111d36', '#91c6ff')
    a, b = ('#dbeaff', '#ede7ff') if light else ('#122f57', '#251e48')
    stylesheet += f"""
    QMainWindow {{background:qlineargradient(x1:0,y1:0,x2:1,y2:1,stop:0 {a},stop:1 {b});}}
    QFrame#panel, QFrame#kpi, QFrame#strip, QTableWidget {{border-radius:14px;}}
    QPushButton {{border-radius:9px;}}
    QLineEdit, QTextEdit, QPlainTextEdit, QComboBox, QAbstractSpinBox {{
      border:1px solid {edge};background-color:{field};border-radius:8px;
    }}
    QLineEdit:focus, QTextEdit:focus, QPlainTextEdit:focus, QComboBox:focus, QAbstractSpinBox:focus {{
      border-color:{accent};
    }}
    QAbstractSpinBox QLineEdit,QComboBox QLineEdit {{border:none;background:transparent;}}
    """
    text = '#152342' if light else '#f1f6ff'
    if brand and re.fullmatch(r'#[0-9a-fA-F]{6}', brand):
        rgb = [int(brand[i:i+2], 16) for i in (1, 3, 5)]
        def mix(base, weight):
            return '#' + ''.join(f'{round(v * weight + base * (1-weight)):02x}' for v in rgb)
        accent = mix(10, .82) if light else mix(255, .4)
        field = mix(250 if light else 30, .06 if finish == 'minimal' else .12)
        surface = mix(255 if light else 31, {'minimal': .02, 'satin': .09, 'frost': .05}.get(finish, .07))
        rail = mix(242 if light else 20, .09)
        hover = mix(236 if light else 42, .15)
        stylesheet += f"""
        QPushButton#chip, QPushButton#chipOn {{min-height:28px;min-width:68px;padding:4px 10px;border-radius:10px;font-size:13px;}}
        QPushButton#chip {{background:{field};color:{text};border:1px solid {edge};}}
        QPushButton#chip:hover {{background:{hover};border-color:{accent};}}
        QLabel#step, QPushButton#chipOn {{background:{brand};color:white;border-color:{brand};}}
        QScrollBar::handle:vertical, QScrollBar::handle:horizontal {{background:{edge};}}
        QWidget#root, QDialog, QScrollArea > QWidget > QWidget {{background:{rail};color:{text};}}
        QFrame#strip, QFrame#panel, QFrame#kpi, QFrame#cascade, QTableWidget,
        QHeaderView::section, QListWidget {{background:{surface};color:{text};}}
        QTableWidget {{background:{surface};alternate-background-color:{field};selection-background-color:{brand};selection-color:white;
            border:1px solid {edge};border-radius:14px;padding:7px;}}
        QTableWidget::item {{color:{text};border-radius:6px;}}
        QTableWidget::item:alternate {{background:{field};}}
        QMenu, QComboBox QAbstractItemView {{border:1px solid {edge};border-radius:10px;padding:5px;background:{surface};color:{text};}}
        QMenu::item {{padding:6px 12px;border-radius:6px;}}
        QMenu::item:selected {{background:{hover};color:{text};}}
        QPushButton#primary:hover {{background:{brand};color:white;border-color:{accent};}}
        QPushButton#ghost, QPushButton#cascRow, QPushButton#cascLeaf {{color:{text};}}
        QPushButton#ghost:hover, QPushButton#cascRow:hover, QPushButton#cascLeaf:hover {{background:{hover};color:{text};}}
        QPushButton:checked, QPushButton#primary {{background:{brand};color:white;border-color:{brand};}}
        QPushButton:hover, QFrame#panel:hover {{border-color:{accent};}}
        QTableWidget::item:selected, QComboBox QAbstractItemView::item:selected {{background:{brand};color:white;}}
        """
    stylesheet += f"""
    QLineEdit, QComboBox, QSpinBox, QDoubleSpinBox, QTextEdit, QPlainTextEdit,
    QComboBox QAbstractItemView {{background:{field};color:{text};selection-background-color:{accent};selection-color:{table_bg};}}
    QSpinBox QLineEdit, QDoubleSpinBox QLineEdit, QComboBox QLineEdit {{background:transparent;color:{text};border:none;}}
    QLineEdit:focus, QComboBox:focus, QSpinBox:focus, QDoubleSpinBox:focus {{border-color:{accent};}}
    """
    return stylesheet
