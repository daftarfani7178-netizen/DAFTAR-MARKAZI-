# -*- coding: utf-8 -*-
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
    app.setStyleSheet(office_style(QSS, theme))
    win = MainWindow(office_theme=theme)
    theme_file = os.environ.get('DM_NATIVE_THEME_FILE')
    if theme_file and theme:
        def sync_theme():
            try:
                with open(theme_file, encoding='utf-8') as stream:
                    win.apply_office_theme(stream.read().strip())
            except (OSError, UnicodeError):
                pass
        theme_timer = QTimer(win)
        theme_timer.timeout.connect(sync_theme)
        theme_timer.start(500)
    host_file = os.environ.get('DM_NATIVE_HWND_FILE')
    if host_file:
        win.setWindowFlag(Qt.WindowType.FramelessWindowHint)
        win.setWindowFlag(Qt.WindowType.NoDropShadowWindowHint)
        win.setMinimumSize(0, 0)
    win.show()
    if host_file:
        with open(host_file, 'w', encoding='ascii') as handle:
            handle.write(str(int(win.winId())) + '|' + str(os.getpid()))
    sys.exit(app.exec())


if __name__ == '__main__':
    main()
