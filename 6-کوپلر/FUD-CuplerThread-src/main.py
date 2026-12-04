# -*- coding: utf-8 -*-
import sys

from PySide6.QtCore import QLocale, Qt
from PySide6.QtGui import QFont
import pythoncom
from PySide6.QtWidgets import QApplication

from ui import QSS, MainWindow


def main():
    pythoncom.CoInitialize()
    app = QApplication(sys.argv)
    # latin digits in every numeric widget (the Persian locale renders 0.00 as ۰.۰۰)
    QLocale.setDefault(QLocale(QLocale.Language.English, QLocale.Country.UnitedStates))
    app.setApplicationName('FUD Cupler Thread')
    app.setOrganizationName('FUD')
    app.setLayoutDirection(Qt.RightToLeft)
    app.setFont(QFont('Segoe UI', 9))
    app.setStyleSheet(QSS)
    win = MainWindow()
    win.show()
    sys.exit(app.exec())


if __name__ == '__main__':
    main()
