# -*- coding: utf-8 -*-
import re
import sys
import os

from PySide6.QtCore import QLocale, Qt, QSettings, QTimer
from PySide6.QtGui import QFont, QFontDatabase
import pythoncom
from PySide6.QtWidgets import QApplication

from ui import QSS, MainWindow
from office_theme import office_style


def main():
    pythoncom.CoInitialize()
    args = list(sys.argv)
    theme = None
    if '--office-theme' in args:
        pos = args.index('--office-theme')
        if pos + 1 < len(args) and args[pos + 1] in ('light', 'dark'):
            theme = args[pos + 1]
            del args[pos:pos + 2]
    profile = os.environ.get('DM_COUPLER_PROFILE')
    if profile:
        os.makedirs(profile, exist_ok=True)
        QSettings.setDefaultFormat(QSettings.Format.IniFormat)
        QSettings.setPath(QSettings.Format.IniFormat, QSettings.Scope.UserScope, profile)
    app = QApplication(args)
    # latin digits in every numeric widget (the Persian locale renders 0.00 as ۰.۰۰)
    QLocale.setDefault(QLocale(QLocale.Language.English, QLocale.Country.UnitedStates))
    app.setApplicationName('FUD Cupler Thread')
    app.setOrganizationName('FUD')
    app.setLayoutDirection(Qt.RightToLeft)
    if theme:
        font_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..',
                                                '3-att maker', 'source', 'Assets', 'Vazirmatn-Regular.ttf'))
        font_id = QFontDatabase.addApplicationFont(font_path)
        families = QFontDatabase.applicationFontFamilies(font_id)
        app.setFont(QFont(families[0] if families else 'Tahoma', 9))
    else:
        app.setFont(QFont('Segoe UI', 9))
    theme_file = os.environ.get('DM_NATIVE_THEME_FILE')
    def read_palette():
        try:
            with open(theme_file, encoding='utf-8') as stream:
                value = stream.read().strip()
            if re.fullmatch(r'(light|dark)\|#[0-9a-fA-F]{6}\|(frost|ambient|minimal|satin)(?:\|[a-z0-9-]+\.ttf\|(?:9\d|1[01]\d|120))?', value):
                return tuple(value.split('|'))
        except (OSError, UnicodeError):
            pass
        return None

    current_theme = read_palette() if theme and theme_file else None
    if current_theme:
        theme = current_theme[0]
    fonts = {}
    def apply_palette(value):
        css = office_style(QSS, *value[:3])
        if len(value) == 5 and os.environ.get('DM_FONT_ROOT'):
            filename, percent = value[3:]
            if filename not in fonts:
                fid = QFontDatabase.addApplicationFont(os.path.join(os.environ['DM_FONT_ROOT'], filename))
                fonts[filename] = QFontDatabase.applicationFontFamilies(fid)
            if fonts[filename]:
                family = fonts[filename][0]
                app.setFont(QFont(family, round(9 * int(percent) / 100)))
                css = css.replace('"Vazirmatn"', '"' + family + '"')
            css = re.sub(r'(font-size:\s*)([\d.]+)px', lambda m: m[1]+str(round(float(m[2])*int(percent)/100))+'px', css)
        app.setStyleSheet(css)
    apply_palette(current_theme or (theme,))
    win = MainWindow(office_theme=theme)
    if theme_file and theme:
        def sync_theme():
            nonlocal current_theme
            value = read_palette()
            if value and value != current_theme:
                mode = value[0]
                if mode != win.office_theme:
                    win.apply_office_theme(mode)
                apply_palette(value)
                current_theme = value
        theme_timer = QTimer(win)
        theme_timer.timeout.connect(sync_theme)
        theme_timer.start(80)
    host_file = os.environ.get('DM_NATIVE_HWND_FILE')
    if host_file:
        win.setWindowFlag(Qt.WindowType.FramelessWindowHint)
        win.setWindowFlag(Qt.WindowType.NoDropShadowWindowHint)
        win.setMinimumSize(0, 0)
        win.move(-32000, -32000)
    win.show()
    if host_file:
        with open(host_file, 'w', encoding='ascii') as handle:
            handle.write(str(int(win.winId())) + '|' + str(os.getpid()))
    sys.exit(app.exec())


if __name__ == '__main__':
    main()
