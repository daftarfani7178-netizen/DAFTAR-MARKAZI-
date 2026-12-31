# -*- coding: utf-8 -*-
"""FUD Cupler Thread — desktop UI (PySide6).

Main page: header + summary strip + two panels (map / results).
Everything that is configuration lives in the settings dialog, the method
description lives in the help dialog.
"""

import json
import os
import re

import pythoncom
from PySide6.QtCore import (QEvent, QPoint, QPointF, QRect, QRectF, QSize,
                            Qt, QTimer, Signal)
from PySide6.QtGui import (QBrush, QColor, QCursor, QFont, QIcon, QLinearGradient,
                           QPainter, QPainterPath, QPixmap, QPolygonF,
                           QRadialGradient)
from PySide6.QtWidgets import (QAbstractItemView, QApplication, QComboBox,
                               QDialog, QDoubleSpinBox, QFileDialog, QFrame,
                               QHBoxLayout, QHeaderView, QLabel, QLineEdit,
                               QCheckBox, QListWidget, QListWidgetItem, QMainWindow, QMenu, QMessageBox,
                               QPushButton, QRadioButton, QScrollArea, QSizePolicy,
                               QSpinBox, QTabWidget, QToolButton,
                               QTableWidget, QTableWidgetItem, QTextBrowser,
                               QVBoxLayout, QWidget)

import acad
import engine
import shapes
import member_couplers
from office_theme import office_style, office_color, office_recolor

ACCENT = '#38bdf8'
VIOLET = '#a78bfa'
GREEN = '#34d399'
AMBER = '#fbbf24'
PINK = '#f472b6'

QSS = """
* { font-family: "Segoe UI", "Tahoma", "Iranian Sans"; }
QWidget { color: #e7eefb; font-size: 13px; }
QWidget#root { background: #070b12; }

QFrame#strip { background: #0f1724; border: 1px solid #1b2637; border-radius: 14px; }
QLabel#stripLabel { color: #8b9cb4; font-size: 11px; }
QLabel#stripValue { font-size: 14px; font-weight: 700; }
QLabel#stripDiv { color: #1f2b3d; font-size: 18px; }

QFrame#panel { background: #0f1724; border: 1px solid #1b2637; border-radius: 18px; }
QLabel#step { background: qlineargradient(x1:0,y1:0,x2:1,y2:1,
              stop:0 #22d3ee, stop:1 #0284c7); color: #04121c;
              font-size: 14px; font-weight: 800; border-radius: 10px; }
QLabel#panelTitle { font-size: 16px; font-weight: 700; }
QLabel#panelSub { color: #8b9cb4; font-size: 11.5px; }

QLabel#appTitle { font-size: 21px; font-weight: 800; }
QLabel#appSub { color: #8b9cb4; font-size: 12px; }
QLabel#fieldLabel { color: #a9b6cc; font-size: 11.5px; font-weight: 600; }
QLabel#hint { color: #6f7f96; font-size: 10.5px; }
QLabel#muted { color: #8b9cb4; font-size: 11px; }
QLabel#status { color: #8b98ad; font-size: 11px; }

QFrame#kpi { background: #0c1420; border: 1px solid #1b2637; border-radius: 14px; }
QLabel#kpiTitle { color: #8b9cb4; font-size: 11px; }
QLabel#kpiValue { font-size: 23px; font-weight: 800; }
QLabel#kpiSub { color: #647084; font-size: 10px; }

QPushButton { background: #161c29; border: 1px solid #2c3648; border-radius: 9px;
              padding: 8px 15px; color: #e7eefb; font-size: 13px; }
QPushButton:hover { background: #1e2634; }
QPushButton:pressed { background: #121a26; }
QPushButton#primary { background: #0ea5e9; border: 1px solid #0ea5e9; color: #04121c; font-weight: 700; }
QPushButton#primary:hover { background: #38bdf8; border-color: #38bdf8; }
QPushButton#ghost { background: transparent; border: 1px solid #2c3648; color: #a9b6cc; }
QPushButton#ghost:hover { background: rgba(56, 189, 248, 0.10); color: #e7eefb; }
QPushButton:disabled { color: #566174; border-color: #212a37; background: #121722; }

QLineEdit, QComboBox, QSpinBox, QDoubleSpinBox {
    background: #0c111a; border: 1px solid #2c3648; border-radius: 8px;
    padding: 7px 10px; color: #e7eefb; }
QLineEdit:focus, QComboBox:focus { border-color: #2f6f8f; }
QComboBox { padding: 7px 10px 7px 30px; }
QComboBox::drop-down { border: none; width: 0px; }
QComboBox::down-arrow { image: none; width: 0px; height: 0px; }
QComboBox QAbstractItemView { background: #121722; border: 1px solid #2c3648;
    selection-background-color: #16324a; outline: none; }
QSpinBox QLineEdit, QDoubleSpinBox QLineEdit { border: none; background: transparent;
    padding: 0px; border-radius: 0px; }
QSpinBox::up-button, QSpinBox::down-button,
QDoubleSpinBox::up-button, QDoubleSpinBox::down-button { width: 0px; border: none; }

QTableWidget { background: rgba(12, 20, 32, 0.62); alternate-background-color: rgba(16, 25, 39, 0.50);
    border: 1px solid #1b2637; border-radius: 12px; gridline-color: #1a2130;
    selection-background-color: #16324a; }
QHeaderView::section { background: #131d2c; color: #a9b6cc; border: none;
    border-bottom: 1px solid #2c3648; padding: 7px 6px; font-size: 11px; font-weight: 600; }
QTableWidget::item { padding: 3px 6px; }

QListWidget { background: #0c111a; border: 1px solid #2c3648; border-radius: 10px; padding: 4px; }
QListWidget::item { padding: 8px 10px; border-radius: 6px; }
QListWidget::item:selected { background: #16324a; color: #ffffff; }
QListWidget::indicator { width: 15px; height: 15px; border: 1px solid #2c3648;
    border-radius: 4px; background: #0c111a; }
QListWidget::indicator:checked { background: #0ea5e9; border-color: #0ea5e9; }
QRadioButton { color: #e7eefb; padding: 4px 2px; }
QCheckBox { color: #b9c7db; spacing: 7px; }
QCheckBox::indicator { width: 15px; height: 15px; border: 1px solid #2c3648;
    border-radius: 4px; background: #0c111a; }
QCheckBox::indicator:hover { border-color: #3d4b63; }
QCheckBox::indicator:checked { background: #0ea5e9; border-color: #0ea5e9; }

QTabWidget::pane { border: 1px solid #1b2637; border-radius: 12px;
    background: rgba(12, 20, 32, 0.55); top: -1px; }
QTabBar::tab { background: transparent; color: #8b9cb4; padding: 8px 20px;
    border: none; font-size: 12px; }
QTabBar::tab:selected { color: #e7eefb; font-weight: 600;
    border-bottom: 2px solid #38bdf8; }
QTabBar::tab:hover { color: #e7eefb; }

QScrollBar:vertical { background: transparent; width: 10px; margin: 0; }
QScrollBar::handle:vertical { background: #2a3346; border-radius: 5px; min-height: 30px; }
QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical { height: 0; }
QScrollBar:horizontal { background: transparent; height: 10px; margin: 0; }
QScrollBar::handle:horizontal { background: #2a3346; border-radius: 5px; min-width: 30px; }
QScrollBar::add-line:horizontal, QScrollBar::sub-line:horizontal { width: 0; }

QTextBrowser { background: #0c1420; border: 1px solid #1b2637; border-radius: 12px; padding: 10px; }
QDialog { background-color: #0f1724; }

QFrame#cascade { background: #101a28; border: 1px solid #2b3850; border-radius: 14px; }
QPushButton#cascRow { background: transparent; border: none; color: #dbe6f5;
    font-size: 12.5px; text-align: right; padding: 8px 12px; border-radius: 8px; }
QPushButton#cascRow:hover { background: rgba(56, 189, 248, 0.10); }
QPushButton#cascLeaf { background: transparent; border: none; color: #b9c7db;
    font-size: 12.5px; text-align: right; padding: 8px 12px; border-radius: 8px; }
QPushButton#cascLeaf:hover { background: rgba(56, 189, 248, 0.16); color: #ffffff; }
QPushButton#cascOn { background: rgba(56, 189, 248, 0.18); color: #7dd3fc;
    border: none; font-size: 12.5px; font-weight: 700; text-align: right;
    padding: 8px 12px; border-radius: 8px; }
QPushButton#elBtn { background: #0c111a; border: 1px solid #2c3648; border-radius: 8px;
    color: #e7eefb; font-size: 12px; padding: 6px 12px; text-align: right; }
QPushButton#elBtn:hover { background: #141d2b; }

QPushButton#chip { background: #0c111a; border: 1px solid #2c3648; border-radius: 8px;
    color: #a9b6cc; font-size: 11.5px; padding: 5px 14px; }
QPushButton#chip:hover { background: #141d2b; color: #e7eefb; }
QPushButton#chipOn { background: rgba(56, 189, 248, 0.16); border: 1px solid #2f6f8f;
    border-radius: 8px; color: #7dd3fc; font-size: 11.5px; font-weight: 700;
    padding: 5px 14px; }

QToolButton#ghost { background: transparent; border: 1px solid #2c3648; border-radius: 9px;
    color: #a9b6cc; font-size: 13px; padding: 7px 13px; }
QToolButton#ghost:hover { background: rgba(56, 189, 248, 0.10); color: #e7eefb; }
QToolButton#ghost::menu-indicator { image: none; width: 0px; }

QFrame#shapeRow { background: #0c1420; border: 1px solid #1b2637; border-radius: 12px; }
QLabel#shapeThumb { background: #070b12; border: 1px solid #1b2637; border-radius: 9px; }
QLabel#shapeName { font-size: 12.5px; font-weight: 700; }
QMessageBox { background-color: #121722; }
QMessageBox QLabel { color: #e7eefb; background: transparent; }
QMessageBox QPushButton { background: #161c29; border: 1px solid #2c3648; color: #e7eefb;
    min-width: 78px; padding: 6px 16px; border-radius: 8px; }
QMessageBox QPushButton:hover { background: #1e2634; }
QMessageBox QPushButton:default { background: #0ea5e9; border-color: #0ea5e9; color: #04121c; font-weight: 700; }
QToolTip { background: #121722; color: #dbe6f5; border: 1px solid #2c3648;
    border-radius: 6px; padding: 5px 8px; }
QFileDialog QLabel, QFileDialog QCheckBox { color: #e7eefb; }
QFileDialog QTreeView, QFileDialog QListView { background: #0c111a; color: #e7eefb;
    alternate-background-color: #141a26; }
QFileDialog QLineEdit, QFileDialog QComboBox { background: #0c111a; color: #e7eefb; }
"""


# --------------------------------------------------------------------------- #
#  small widgets
# --------------------------------------------------------------------------- #

class ReportHeader(QHeaderView):
    """Paint complete opaque header sections without native hover artifacts."""
    def __init__(self, parent=None):
        super().__init__(Qt.Orientation.Horizontal, parent)
        self.viewport().setAttribute(Qt.WidgetAttribute.WA_OpaquePaintEvent, True)

    def _colors(self):
        theme = QApplication.instance().property('officeTheme')
        if theme in ('light', 'dark'):
            palette = self.parentWidget().palette()
            return palette.alternateBase().color(), palette.text().color(), palette.mid().color()
        return QColor('#131d2c'), QColor('#a9b6cc'), QColor('#2c3648')

    def paintEvent(self, event):
        painter = QPainter(self.viewport())
        if QApplication.instance().property('officeTheme') in ('light', 'dark'):
            painter.fillRect(event.rect(), self.parentWidget().palette().base())
            path = QPainterPath()
            path.addRoundedRect(QRectF(self.viewport().rect()), 8, 8)
            painter.setRenderHint(QPainter.Antialiasing)
            painter.setClipPath(path)
        painter.fillRect(event.rect(), self._colors()[0])
        # Native QHeaderView would repaint the unused width with the system palette.
        for logical in range(self.count()):
            if self.isSectionHidden(logical):
                continue
            section = QRect(self.sectionViewportPosition(logical), 0,
                            self.sectionSize(logical), self.viewport().height())
            if section.intersects(event.rect()):
                self.paintSection(painter, section, logical)
        painter.end()

    def paintSection(self, painter, rect, logical):
        if not rect.isValid():
            return
        background, foreground, border = self._colors()
        painter.save()
        painter.fillRect(rect, background)
        painter.setPen(border)
        painter.drawLine(rect.bottomLeft(), rect.bottomRight())
        painter.setPen(foreground)
        text = self.model().headerData(logical, Qt.Orientation.Horizontal, Qt.ItemDataRole.DisplayRole)
        painter.drawText(rect.adjusted(6, 2, -6, -2), int(Qt.AlignmentFlag.AlignCenter | Qt.TextFlag.TextSingleLine), str(text or ''))
        painter.restore()


class GlowFrame(QFrame):
    """A frame whose surface lights up around the mouse pointer.

    A single shared timer drives every registered frame, so adding the effect
    to a widget only costs a paint callback.  The light fades in when the
    pointer enters the frame, follows it with a short trail, and fades out
    again on leave — no borders, no hover outlines.
    """

    _frames = []
    _timer = None

    def __init__(self, parent=None, radius=300.0, strength=44,
                 corner=16.0, tint='#38bdf8'):
        super().__init__(parent)
        self.g_radius = float(radius)
        self.g_strength = float(strength)
        self.g_corner = float(corner)
        self.g_tint = QColor(tint)
        self.g_val = 0.0
        self.g_aim = QPointF(-1e5, -1e5)
        self.g_pos = QPointF(-1e5, -1e5)
        self._painted = None
        if QApplication.instance().property("officeTheme"):
            return
        GlowFrame._frames.append(self)
        GlowFrame._ensure_timer()

    # -- shared animation loop ------------------------------------------
    @classmethod
    def _ensure_timer(cls):
        if cls._timer is None:
            cls._timer = QTimer()
            cls._timer.setInterval(28)
            cls._timer.timeout.connect(GlowFrame._tick)
            cls._timer.start()

    @classmethod
    def _tick(cls):
        cur = QCursor.pos()
        for f in list(cls._frames):
            try:
                live = f.isVisible() and f.window().isActiveWindow()
            except RuntimeError:
                cls._frames.remove(f)
                continue

            inside = False
            if live:
                lp = f.mapFromGlobal(cur)
                inside = f.rect().contains(lp)
                if inside:
                    f.g_aim = QPointF(lp)

            target = 1.0 if inside else 0.0
            step = target - f.g_val
            if abs(step) < 1e-3:
                f.g_val = target
                step = 0.0
            else:
                f.g_val += step * 0.20
                if abs(target - f.g_val) < 0.012:
                    f.g_val = target

            if f.g_aim.x() < -9e4:
                continue

            moved = False
            if f.g_pos.x() < -9e4:
                f.g_pos = QPointF(f.g_aim)
                moved = True
            else:
                dx = f.g_aim.x() - f.g_pos.x()
                dy = f.g_aim.y() - f.g_pos.y()
                if abs(dx) > 0.6 or abs(dy) > 0.6:
                    f.g_pos = QPointF(f.g_pos.x() + dx * 0.38,
                                      f.g_pos.y() + dy * 0.38)
                    moved = True
                else:
                    f.g_pos = QPointF(f.g_aim)

            if f.g_val <= 0.0:
                if f._painted is not None:
                    f._painted = None
                    f.update()
                continue
            if not moved and step == 0.0:
                continue

            r = f.g_radius + 6
            dirty = QRect(int(f.g_pos.x()) - int(r), int(f.g_pos.y()) - int(r),
                          int(2 * r), int(2 * r))
            if f._painted is not None:
                dirty = dirty.united(f._painted)
            f._painted = dirty
            f.update(dirty)

    # -- painting --------------------------------------------------------
    def paintEvent(self, ev):
        super().paintEvent(ev)
        if self.g_val <= 0.012 or self.g_pos.x() < -9e4:
            return
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing, True)
        rect = QRectF(self.rect()).adjusted(1.0, 1.0, -1.0, -1.0)
        path = QPainterPath()
        if self.g_corner > 0:
            path.addRoundedRect(rect, self.g_corner, self.g_corner)
        else:
            path.addRect(rect)
        p.setClipPath(path)
        p.setCompositionMode(QPainter.CompositionMode_Plus)

        a = max(0, int(round(self.g_strength * self.g_val)))
        c0 = QColor(self.g_tint)
        c0.setAlpha(a)
        c1 = QColor(self.g_tint)
        c1.setAlpha(int(a * 0.40))
        c2 = QColor(self.g_tint)
        c2.setAlpha(0)
        grad = QRadialGradient(self.g_pos, self.g_radius)
        grad.setColorAt(0.0, c0)
        grad.setColorAt(0.45, c1)
        grad.setColorAt(1.0, c2)
        p.fillPath(path, QBrush(grad))
        p.end()


class GlowOverlay(QWidget):
    """Window-wide spotlight that follows the pointer.

    It is a translucent child painted above every other widget, so the light
    falls on the tables and cards too — not only on the empty background.
    The intensity eases in on enter and out on leave, and the centre trails
    the pointer slightly for a softer feel.
    """

    def __init__(self, host, radius=500.0, strength=52.0, tint='#38bdf8'):
        super().__init__(host)
        self.setAttribute(Qt.WA_TransparentForMouseEvents, True)
        self.setAttribute(Qt.WA_NoSystemBackground, True)
        self.setAttribute(Qt.WA_TranslucentBackground, True)
        self.radius = float(radius)
        self.strength = float(strength)
        self.tint = QColor(tint)
        self.val = 0.0
        self.pos = QPointF(-1e5, -1e5)
        self.aim = QPointF(-1e5, -1e5)
        self._painted = None
        self.setGeometry(host.rect())
        self.raise_()
        host.installEventFilter(self)
        self._timer = QTimer(self)
        self._timer.setInterval(28)
        self._timer.timeout.connect(self._tick)
        self._timer.start()

    def follow(self):
        self.setGeometry(self.parentWidget().rect())
        self.raise_()

    def eventFilter(self, obj, ev):
        if obj is self.parentWidget() and ev.type() == QEvent.Resize:
            self.setGeometry(obj.rect())
            self.raise_()
        return False

    def _tick(self):
        if not self.isVisible():
            return
        lp = self.mapFromGlobal(QCursor.pos())
        inside = (self.rect().contains(lp) and self.window().isActiveWindow()
                  and not QApplication.activeModalWidget())
        if inside:
            self.aim = QPointF(lp)

        target = 1.0 if inside else 0.0
        step = target - self.val
        if abs(step) < 1e-3:
            self.val = target
            step = 0.0
        else:
            self.val += step * 0.16
            if abs(target - self.val) < 0.012:
                self.val = target

        if self.aim.x() < -9e4:
            return
        moved = False
        if self.pos.x() < -9e4:
            self.pos = QPointF(self.aim)
            moved = True
        else:
            dx = self.aim.x() - self.pos.x()
            dy = self.aim.y() - self.pos.y()
            if abs(dx) > 0.6 or abs(dy) > 0.6:
                self.pos = QPointF(self.pos.x() + dx * 0.34,
                                   self.pos.y() + dy * 0.34)
                moved = True
            else:
                self.pos = QPointF(self.aim)

        if self.val <= 0.0:
            if self._painted is not None:
                self._painted = None
                self.update()
            return
        if not moved and step == 0.0:
            return

        r = self.radius + 6
        dirty = QRect(int(self.pos.x()) - int(r), int(self.pos.y()) - int(r),
                      int(2 * r), int(2 * r))
        if self._painted is not None:
            dirty = dirty.united(self._painted)
        self._painted = dirty
        self.update(dirty)

    def paintEvent(self, ev):
        if self.val <= 0.012 or self.pos.x() < -9e4:
            return
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing, True)
        p.setCompositionMode(QPainter.CompositionMode_Plus)
        a = max(0, int(round(self.strength * self.val)))
        c0 = QColor(self.tint); c0.setAlpha(a)
        c1 = QColor(self.tint); c1.setAlpha(int(a * 0.38))
        c2 = QColor(self.tint); c2.setAlpha(0)
        grad = QRadialGradient(self.pos, self.radius)
        grad.setColorAt(0.0, c0)
        grad.setColorAt(0.45, c1)
        grad.setColorAt(1.0, c2)
        p.fillRect(self.rect(), QBrush(grad))
        p.end()


class KpiCard(GlowFrame):
    def __init__(self, title, color, parent=None):
        super().__init__(parent, radius=230, strength=46, corner=14)
        self.setObjectName('kpi')
        self.color = color
        lay = QVBoxLayout(self)
        lay.setContentsMargins(15, 12, 15, 12)
        lay.setSpacing(2)
        self.t = QLabel(title)
        self.t.setObjectName('kpiTitle')
        self.t.setAlignment(Qt.AlignRight | Qt.AlignAbsolute | Qt.AlignVCenter)
        self.v = QLabel('—')
        self.v.setObjectName('kpiValue')
        self.v.setStyleSheet('color: %s;' % office_color(color, QApplication.instance().property('officeTheme')))
        self.s = QLabel('')
        self.s.setObjectName('kpiSub')
        self.s.setWordWrap(True)
        self.s.setAlignment(Qt.AlignRight | Qt.AlignAbsolute | Qt.AlignVCenter)
        self.s.setWordWrap(True)
        lay.addWidget(self.t)
        lay.addWidget(self.v)
        lay.addWidget(self.s)
        lay.addStretch(1)

    def set(self, value, sub=''):
        self.v.setText(value)
        self.s.setText(sub)


class StatItem(QWidget):
    def __init__(self, title, color, parent=None):
        super().__init__(parent)
        lay = QHBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(7)
        self.t = QLabel(title)
        self.t.setObjectName('stripLabel')
        self.v = QLabel('—')
        self.v.setObjectName('stripValue')
        self.v.setStyleSheet('color: %s;' % office_color(color, QApplication.instance().property('officeTheme')))
        lay.addWidget(self.t)
        lay.addWidget(self.v)

    def set(self, value):
        self.v.setText(value)


class Combo(QComboBox):
    """QComboBox without a stylesheet image: the arrow is painted by hand."""

    def paintEvent(self, event):
        super().paintEvent(event)
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        p.setPen(Qt.NoPen)
        p.setBrush(QColor('#8b98ad'))
        cy = self.height() / 2.0
        x = 14.0
        p.drawPolygon(QPolygonF([QPointF(x, cy - 2.2),
                                 QPointF(x + 8, cy - 2.2),
                                 QPointF(x + 4, cy + 3.2)]))
        p.end()


# --------------------------------------------------------------------------- #
#  member bar — every section is a button, sub-options unfold underneath
# --------------------------------------------------------------------------- #

class MemberChip(QPushButton):
    def __init__(self, text):
        super().__init__(text)
        from PySide6.QtCore import QVariantAnimation
        self.fade = QVariantAnimation(self)
        self.fade.setDuration(160)
        self.fade.valueChanged.connect(self._paint_edge)

    def _paint_edge(self, color):
        self.setStyleSheet("border:1px solid " + color.name() + ";")

    def event(self, e):
        if hasattr(self, 'fade') and self.objectName() == 'chip' and e.type() in (QEvent.Enter, QEvent.Leave):
            on = e.type() == QEvent.Enter
            self.fade.stop()
            self.fade.setStartValue(self.fade.currentValue() or self.palette().mid().color())
            self.fade.setEndValue(self.palette().highlight().color() if on else self.palette().mid().color())
            self.fade.start()
        return super().event(e)


class MemberBar(QWidget):
    """Inline selector: the four sections sit on top as buttons; the chosen one
    stays lit and its sub-options appear in the row underneath (three levels for
    the shear wall)."""

    changed = Signal(str)

    def __init__(self, key='column_main', parent=None):
        super().__init__(parent)
        self.key = engine.element_key(key)
        self._body = None
        self.v = QVBoxLayout(self)
        self.v.setContentsMargins(0, 0, 0, 0)
        self.v.setSpacing(6)
        self._rebuild()

    # -- path helpers ----------------------------------------------------
    def _path(self):
        def walk(nodes, trail):
            for n in nodes:
                t = trail + [n]
                if n.get('children'):
                    got = walk(n['children'], t)
                    if got:
                        return got
                elif n['key'] == self.key:
                    return t
            return None
        return walk(engine.ELEMENT_TREE, []) or []

    @staticmethod
    def _first_leaf(node):
        while node.get('children'):
            node = node['children'][0]
        return node['key']

    def _choose(self, node):
        # clicking the branch you are already in must not reset the leaf
        if any(n['key'] == node['key'] for n in self._path()):
            return
        key = node['key'] if not node.get('children') else self._first_leaf(node)
        moved = key != self.key
        self.key = engine.element_key(key)
        self._rebuild()
        if moved:
            self.changed.emit(self.key)

    def set_key(self, key):
        self.key = engine.element_key(key)
        self._rebuild()

    # -- drawing ---------------------------------------------------------
    def _rebuild(self):
        if self._body is not None:
            self._body.setParent(None)
            self._body.deleteLater()
        self._body = QWidget()
        lay = QVBoxLayout(self._body)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(6)

        path = self._path()
        nodes = engine.ELEMENT_TREE
        row = QHBoxLayout()
        row.setSpacing(6)
        for depth in range(len(path)):
            if depth:
                divider = QFrame()
                divider.setFrameShape(QFrame.VLine)
                row.addWidget(divider)
            if depth == 0:
                tag = QLabel('عضو')
                tag.setObjectName('muted')
                row.addWidget(tag)
                row.addSpacing(2)
            for n in nodes:
                on = n['key'] == path[depth]['key']
                b = MemberChip(n['label'])
                b.setObjectName('chipOn' if on else 'chip')
                b.setCursor(Qt.PointingHandCursor)
                b.clicked.connect(lambda _=False, nd=n: self._choose(nd))
                row.addWidget(b)
            nodes = path[depth].get('children') or []
        row.addStretch(1)
        lay.addLayout(row)
        scroll = QScrollArea()
        scroll.setFrameShape(QFrame.NoFrame)
        scroll.setWidgetResizable(True)
        scroll.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        scroll.setWidget(self._body)
        scroll.setFixedHeight(max(42, self._body.minimumSizeHint().height()) + scroll.horizontalScrollBar().sizeHint().height())
        self._body = scroll
        self.v.addWidget(scroll)


class ShapeCard(QFrame):
    """Small card used in the coupler tab: preview + count."""

    def __init__(self, title, color=ACCENT, parent=None):
        super().__init__(parent)
        self.setObjectName('kpi')
        lay = QHBoxLayout(self)
        lay.setContentsMargins(10, 8, 10, 8)
        lay.setSpacing(14)
        self.thumb = QLabel()
        self.thumb.setObjectName('shapeThumb')
        self.thumb.setFixedSize(104, 58)
        self.thumb.setAlignment(Qt.AlignCenter)
        lay.addWidget(self.thumb)
        box = QWidget()
        col = QVBoxLayout(box)
        col.setContentsMargins(0, 0, 0, 0)
        col.setSpacing(1)
        self.t = QLabel(title)
        self.t.setObjectName('kpiTitle')
        self.t.setAlignment(Qt.AlignRight | Qt.AlignAbsolute | Qt.AlignVCenter)
        self.n = QLabel('—')
        self.n.setStyleSheet('color: %s; font-size: 16px; font-weight: 700;' % office_color(color, QApplication.instance().property('officeTheme')))
        self.n.setAlignment(Qt.AlignRight | Qt.AlignAbsolute | Qt.AlignVCenter)
        self.s = QLabel('')
        self.s.setObjectName('kpiSub')
        self.s.setWordWrap(True)
        self.s.setAlignment(Qt.AlignRight | Qt.AlignAbsolute | Qt.AlignVCenter)
        col.addWidget(self.t)
        col.addWidget(self.n)
        col.addWidget(self.s)
        col.addStretch(1)
        lay.addWidget(box, 1)


# --------------------------------------------------------------------------- #
#  block picker (settings › معرفی شکل کوپلر)
# --------------------------------------------------------------------------- #

class PickShapeDialog(QDialog):
    """Small confirmation before the app grabs AutoCAD's selection prompt."""

    def __init__(self, parent, kind):
        super().__init__(parent)
        self.setWindowTitle('فراخوانی بلاک از اتوکد')
        self.setLayoutDirection(Qt.RightToLeft)
        self.setMinimumWidth(470)
        self.setWindowFlag(Qt.WindowStaysOnTopHint, True)

        v = QVBoxLayout(self)
        v.setContentsMargins(20, 18, 20, 16)
        v.setSpacing(10)

        t = QLabel('انتخاب بلاک %s' % shapes.TITLES.get(kind, kind))
        t.setStyleSheet('font-size:14px; font-weight:700;')
        v.addWidget(t)

        body = QLabel('برنامه به اتوکد وصل می‌شود و پنجره اتوکد فعال می‌گردد.\n'
                      'لطفاً بلاک کوپلر مورد نظر را در نقشه انتخاب کنید و Enter بزنید.\n'
                      'برای انصراف، در اتوکد Esc بزنید.')
        body.setWordWrap(True)
        body.setObjectName('muted')
        v.addWidget(body)

        row = QHBoxLayout()
        ok = QPushButton('انتخاب در اتوکد')
        ok.setObjectName('primary')
        ok.clicked.connect(self.accept)
        cancel = QPushButton('لغو')
        cancel.setObjectName('ghost')
        cancel.clicked.connect(self.reject)
        row.addWidget(ok)
        row.addStretch(1)
        row.addWidget(cancel)
        v.addLayout(row)


class ShapeGallery(QDialog):
    """Full window with every block of the drawing and a large, sharp preview.

    One or several blocks can be ticked — several when the same coupler is drawn
    with more than one block name."""

    def __init__(self, parent, app, names, kind, current=''):
        super().__init__(parent)
        self.setWindowTitle('بلاک‌های کوپلر — %s' % shapes.TITLES.get(kind, kind))
        self.resize(1000, 660)
        self.setLayoutDirection(Qt.RightToLeft)
        self.app = app
        self.kind = kind
        self.cache = {}
        self.current = current

        v = QVBoxLayout(self)
        v.setContentsMargins(16, 14, 16, 14)
        v.setSpacing(10)

        head = QLabel('همه بلاک‌های این نقشه — یک یا چند مورد را تیک بزنید')
        head.setStyleSheet('font-size:13px; font-weight:700;')
        v.addWidget(head)
        sub = QLabel('با کلیک روی هر بلاک، شکلش در سمت چپ با اندازه بزرگ نشان داده می‌شود.')
        sub.setObjectName('hint')
        v.addWidget(sub)

        row = QHBoxLayout()
        row.setSpacing(12)

        left = QVBoxLayout()
        left.setSpacing(6)
        self.f = QLineEdit()
        self.f.setPlaceholderText('جستجوی نام بلاک…')
        self.f.setMinimumWidth(300)
        left.addWidget(self.f)
        self.lst = QListWidget()
        self.lst.setMinimumWidth(300)
        self.lst.setAlternatingRowColors(False)
        for nm in names:
            it = QListWidgetItem(nm)
            it.setFlags(it.flags() | Qt.ItemIsUserCheckable)
            it.setCheckState(Qt.Checked if nm == current else Qt.Unchecked)
            self.lst.addItem(it)
        left.addWidget(self.lst, 1)
        self.count_lbl = QLabel('')
        self.count_lbl.setObjectName('hint')
        left.addWidget(self.count_lbl)
        row.addLayout(left, 0)

        right = QVBoxLayout()
        right.setSpacing(6)
        self.thumb = QLabel()
        self.thumb.setObjectName('shapeThumb')
        self.thumb.setAlignment(Qt.AlignCenter)
        self.thumb.setMinimumSize(560, 400)
        self.thumb.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Expanding)
        right.addWidget(self.thumb, 1)
        self.info = QLabel('')
        self.info.setObjectName('hint')
        self.info.setWordWrap(True)
        right.addWidget(self.info)
        row.addLayout(right, 1)

        v.addLayout(row, 1)

        btns = QHBoxLayout()
        ok = QPushButton('ثبت انتخاب')
        ok.setObjectName('primary')
        ok.clicked.connect(self.accept)
        cancel = QPushButton('انصراف')
        cancel.setObjectName('ghost')
        cancel.clicked.connect(self.reject)
        btns.addWidget(ok)
        btns.addStretch(1)
        btns.addWidget(cancel)
        v.addLayout(btns)

        self.f.textChanged.connect(self._filter)
        self.lst.currentItemChanged.connect(lambda cur, _prev: self._preview(cur))
        self.lst.itemClicked.connect(self._toggle)
        self.lst.itemChanged.connect(lambda *_: self._count())
        self._count()

    # -- list helpers ----------------------------------------------------
    def _filter(self, text):
        t = text.strip().lower()
        for i in range(self.lst.count()):
            it = self.lst.item(i)
            it.setHidden(bool(t) and t not in it.text().lower())

    def _toggle(self, item):
        if item is None:
            return
        item.setCheckState(Qt.Unchecked if item.checkState() == Qt.Checked else Qt.Checked)

    def _count(self):
        n = len(self.selected())
        self.count_lbl.setText('%d بلاک انتخاب شده' % n if n else 'هنوز چیزی انتخاب نشده')

    def _preview(self, item):
        if item is None:
            return
        name = item.text()
        if name not in self.cache:
            try:
                self.cache[name] = acad.shape_from_block(self.app, name)
            except Exception as exc:                   # noqa: BLE001
                self.cache[name] = None
                self.info.setText('خواندن این بلاک ممکن نشد: %s' % exc)
        rec = self.cache[name]
        if rec:
            self.thumb.setPixmap(shapes.pixmap(rec, 560, 400, bg='#070b12'))
            self.info.setText('%s  ·  %d جزء  ·  %s' % (
                name, len(rec.get('ents') or []),
                'دارای شکل هندسی' if rec.get('ents') else 'بدون شکل'))

    def selected(self):
        out = []
        for i in range(self.lst.count()):
            it = self.lst.item(i)
            if it.checkState() == Qt.Checked:
                out.append(it.text())
        return out


# --------------------------------------------------------------------------- #
#  settings dialog
# --------------------------------------------------------------------------- #

class SettingsDialog(QDialog):
    def __init__(self, win):
        super().__init__(win)
        self.win = win
        self.setWindowTitle('تنظیمات')
        self.resize(1004, 812)
        self.setLayoutDirection(Qt.RightToLeft)

        outer = QVBoxLayout(self)
        outer.setContentsMargins(20, 18, 20, 16)
        outer.setSpacing(12)

        title = QLabel('تنظیمات خواندن نقشه و قواعد محاسبه')
        title.setStyleSheet('font-size:15px; font-weight:700;')
        outer.addWidget(title)
        sub = QLabel('این مقادیر ذخیره می‌شوند و روی برداشت بعدی هم اعمال می‌گردند.')
        sub.setObjectName('hint')
        outer.addWidget(sub)

        self.tabs = QTabWidget()
        self.tabs.addTab(self._page_general(), 'عمومی')
        for section, name in (('foundation', 'فونداسیون'), ('column', 'ستون'),
                              ('wall', 'دیوار برشی'), ('beam', 'تیر')):
            self.tabs.addTab(self._page_member(section, name), name)
        outer.addWidget(self.tabs, 1)

        btns = QHBoxLayout()
        self.b_save = QPushButton('ذخیره و اعمال')
        self.b_save.setObjectName('primary')
        self.b_save.clicked.connect(self.win.apply_settings)
        self.b_reset = QPushButton('بازگشت به پیش‌فرض')
        self.b_reset.setObjectName('ghost')
        self.b_reset.clicked.connect(self.win.reset_settings)
        self.b_cancel = QPushButton('انصراف')
        self.b_cancel.setObjectName('ghost')
        self.b_cancel.clicked.connect(self.reject)
        btns.addWidget(self.b_save)
        btns.addWidget(self.b_reset)
        btns.addStretch(1)
        btns.addWidget(self.b_cancel)
        outer.addLayout(btns)

    # ---------------- pages ----------------
    def _page_general(self):
        inner = QWidget()
        iv = QVBoxLayout(inner)
        iv.setContentsMargins(14, 14, 14, 14)
        iv.setSpacing(14)
        body = QHBoxLayout()
        body.setSpacing(18)
        body.addWidget(self._group_read(), 1)
        body.addWidget(self._group_rules(), 1)
        iv.addLayout(body)
        iv.addWidget(self._group_shapes())
        iv.addStretch(1)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.NoFrame)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        scroll.setStyleSheet('QScrollArea { border: none; background: transparent; }'
                             'QScrollArea > QWidget > QWidget { background: transparent; }')
        scroll.setWidget(inner)
        return scroll

    def _page_member(self, section, name):
        page = QWidget()
        v = QVBoxLayout(page)
        v.setContentsMargins(16, 16, 16, 16)
        v.setSpacing(10)

        title = QLabel('قواعد عضو: %s' % name)
        title.setStyleSheet('font-size:13px; font-weight:700;')
        v.addWidget(title)
        sub = QLabel('هر ردیف یک زیرشاخه از همین عضو است. «کوپلر انتهایی» فقط روی همان '
                     'زیرشاخه اثر می‌گذارد؛ بقیهٔ تنظیمات در برگ «عمومی» است.')
        sub.setObjectName('hint')
        sub.setWordWrap(True)
        v.addWidget(sub)

        self.rule_widgets = getattr(self, 'rule_widgets', {})
        for key, label in engine.members_of(section):
            v.addWidget(self._rule_row(key, label))
        v.addStretch(1)
        return page

    def _rule_row(self, key, label):
        f = QFrame()
        f.setObjectName('shapeRow')
        h = QHBoxLayout(f)
        h.setContentsMargins(12, 10, 12, 10)
        h.setSpacing(12)

        box = QVBoxLayout()
        box.setSpacing(2)
        t = QLabel(label)
        t.setObjectName('shapeName')
        hint = QLabel(engine.ELEMENT_RULES[key]['label'])
        hint.setObjectName('hint')
        box.addWidget(t)
        box.addWidget(hint)
        h.addLayout(box, 1)

        chk = QCheckBox('کوپلر انتهایی دارد')
        chk.setStyleSheet(office_recolor('color: #b9c7db; font-size: 11.5px;', QApplication.instance().property('officeTheme')))
        h.addWidget(chk)

        self.rule_widgets[key] = chk
        return f

    def _field(self, label, widget, hint=''):
        box = QWidget()
        v = QVBoxLayout(box)
        v.setContentsMargins(0, 0, 0, 0)
        v.setSpacing(3)
        l = QLabel(label)
        l.setObjectName('fieldLabel')
        v.addWidget(l)
        v.addWidget(widget)
        if hint:
            h = QLabel(hint)
            h.setObjectName('hint')
            h.setWordWrap(True)
            v.addWidget(h)
        return box

    def _group_read(self):
        box = QFrame()
        box.setObjectName('panel')
        v = QVBoxLayout(box)
        v.setContentsMargins(16, 12, 16, 12)
        v.setSpacing(6)
        t = QLabel('خواندن نقشه')
        t.setStyleSheet('font-size:12.5px; font-weight:700;')
        v.addWidget(t)
        h = QLabel('نام بلوک‌ها — لایه میلگرد خودکار تشخیص داده می‌شود')
        h.setObjectName('hint')
        v.addWidget(h)

        self.f_bubble = QLineEdit()
        self.f_coupler = QLineEdit()
        self.f_mesh = Combo()
        self.f_mesh.addItems(['۱ شبکه (همان نقشه)', '۲ شبکه (بالا + پایین)'])
        v.addWidget(self._field('نام بلوک حباب مارک', self.f_bubble))
        v.addWidget(self._field('نام بلوک کوپلر', self.f_coupler))
        self.f_mesh.setToolTip('اگر شبکه بالا عیناً مثل پایین است، ۲ را انتخاب کنید.')
        v.addWidget(self._field('ضریب شبکه', self.f_mesh))
        v.addStretch(1)
        return box

    def _group_rules(self):
        box = QFrame()
        box.setObjectName('panel')
        v = QVBoxLayout(box)
        v.setContentsMargins(16, 12, 16, 12)
        v.setSpacing(6)
        t = QLabel('قواعد محاسبه')
        t.setStyleSheet('font-size:12.5px; font-weight:700;')
        v.addWidget(t)
        h = QLabel('روش شمارش و تفکیک شیت')
        h.setObjectName('hint')
        v.addWidget(h)

        self.f_sheet = Combo()
        self.f_sheet.addItems(['خودکار از روی بلوک عنوان', 'دستی با ارتفاع باند', 'بدون تفکیک'])
        self.f_band = QDoubleSpinBox()
        self.f_band.setRange(0, 100000)
        self.f_band.setDecimals(1)
        self.f_onesided = Combo()
        self.f_onesided.addItems(['نادیده گرفته شود', 'حساب شود'])
        self.f_cmode = Combo()
        self.f_cmode.addItems([
            'هر نماد کوپلر × تعداد مارک  (پیشنهاد برنامه)',
            'سر رزوه ÷ ۲  (روش قدیمی)'])
        self.f_cmode.setToolTip('هر نماد کوپلر = یک کوپلر برای هر میلگردِ همان مارک.')

        v.addWidget(self._field('روش شمارش کوپلر', self.f_cmode,
                                'برای «فونداسیون تقویتی» همیشه روش نمادها (کمترِ دو طرف) '
                                'اعمال می‌شود، مستقل از این انتخاب.'))
        v.addWidget(self._field('تشخیص شیت', self.f_sheet))
        v.addWidget(self._field('ارتفاع باند (واحد نقشه)', self.f_band))
        self.f_onesided.setToolTip('کوپلری که فقط یک میلگرد رویش نشسته، اتصال واقعی نیست.')
        v.addWidget(self._field('کوپلر تک‌طرف (بدون میلگرد در ادامه)', self.f_onesided))
        v.addStretch(1)
        return box

    # ---------------- coupler shapes ----------------
    def _group_shapes(self):
        box = QFrame()
        box.setObjectName('panel')
        v = QVBoxLayout(box)
        v.setContentsMargins(16, 12, 16, 12)
        v.setSpacing(7)

        head = QHBoxLayout()
        t = QLabel('معرفی شکل کوپلر')
        t.setStyleSheet('font-size:12.5px; font-weight:700;')
        head.addWidget(t)
        head.addStretch(1)
        v.addLayout(head)

        h = QLabel('شکل کوپلر انتهایی و میانی را یک بار معرفی کنید؛ همان شکل برای خواندن '
                   'هندسه و نمایش در «هندسه کوپلرها» به کار می‌رود.')
        h.setObjectName('hint')
        h.setWordWrap(True)
        v.addWidget(h)

        self.shape_rows = {}
        self.chk_use = {}
        row = QHBoxLayout()
        row.setSpacing(10)
        for kind in shapes.KINDS:
            item = self._shape_row(kind)
            self.shape_rows[kind] = item
            row.addWidget(item['frame'], 1)
        v.addLayout(row)

        tip = QLabel('تصویر خودکار واضح نشد؟ با Start + Shift + S اسکرین‌شات بگیرید، '
                     'بعد «تصویر» ← «از کلیپ‌بورد».')
        tip.setObjectName('hint')
        tip.setWordWrap(True)
        v.addWidget(tip)
        return box

    def _shape_row(self, kind):
        f = QFrame()
        f.setObjectName('shapeRow')
        v = QVBoxLayout(f)
        v.setContentsMargins(10, 8, 10, 8)
        v.setSpacing(6)

        top = QHBoxLayout()
        top.setSpacing(8)
        thumb = QLabel()
        thumb.setObjectName('shapeThumb')
        thumb.setFixedSize(184, 92)
        thumb.setAlignment(Qt.AlignCenter)
        top.addWidget(thumb)

        box = QWidget()
        col = QVBoxLayout(box)
        col.setContentsMargins(0, 0, 0, 0)
        col.setSpacing(1)
        name = QLabel(shapes.TITLES[kind])
        name.setObjectName('shapeName')
        info = QLabel('معرفی نشده')
        info.setObjectName('hint')
        info.setWordWrap(True)
        col.addWidget(name)
        col.addWidget(info)
        col.addStretch(1)
        top.addWidget(box, 1)
        v.addLayout(top)

        btns = QHBoxLayout()
        btns.setSpacing(6)
        b_pick = QPushButton('فراخوانی از اتوکد')
        b_pick.setObjectName('ghost')
        b_pick.setToolTip('برنامه به اتوکد وصل می‌شود و شما بلاک را انتخاب می‌کنید')
        b_pick.clicked.connect(lambda _=False, k=kind: self.win.pick_shape(k))
        b_blk = QPushButton('از بلاک')
        b_blk.setObjectName('ghost')
        b_blk.setToolTip('از فهرست بلاک‌های همین نقشه انتخاب کنید')
        b_blk.clicked.connect(lambda _=False, k=kind: self.win.pick_shape_block(k))
        b_img = QToolButton()
        b_img.setText('تصویر')
        b_img.setObjectName('ghost')
        b_img.setToolTip('اگر شکل بلاک واضح خوانده نشد، یک اسکرین‌شات بگذارید')
        b_img.setPopupMode(QToolButton.InstantPopup)
        b_img.setCursor(Qt.PointingHandCursor)
        menu = QMenu(b_img)
        a_clip = menu.addAction('از کلیپ‌بورد  (Win+Shift+S)')
        a_clip.triggered.connect(lambda _=False, k=kind: self.win.shape_image(k, 'clip'))
        a_file = menu.addAction('از فایل تصویر…')
        a_file.triggered.connect(lambda _=False, k=kind: self.win.shape_image(k, 'file'))
        b_img.setMenu(menu)
        b_clr = QPushButton('\u00d7')
        b_clr.setObjectName('ghost')
        b_clr.setStyleSheet('color: #f87171; font-size: 16px; padding: 2px;')
        b_clr.setFixedWidth(30)
        b_clr.setToolTip('حذف شکل')
        b_clr.clicked.connect(lambda _=False, k=kind: self.win.clear_shape(k))
        chk = QCheckBox('شناسایی با بلاک')
        chk.setStyleSheet(office_recolor('color: #8b9cb4; font-size: 10.5px;', QApplication.instance().property('officeTheme')))
        chk.setEnabled(False)
        btns.addWidget(b_pick)
        btns.addWidget(b_blk)
        btns.addWidget(b_img)
        btns.addWidget(chk)
        btns.addStretch(1)
        btns.addWidget(b_clr)
        v.addLayout(btns)

        self.chk_use[kind] = chk
        return {'frame': f, 'thumb': thumb, 'info': info, 'chk': chk}


# --------------------------------------------------------------------------- #
#  read dialog — pick any drawing that is open in AutoCAD
# --------------------------------------------------------------------------- #

class ReadDialog(QDialog):
    def __init__(self, win, docs, current=''):
        super().__init__(win)
        self.setWindowTitle('خواندن از نقشه')
        self.resize(560, 430)
        self.setLayoutDirection(Qt.RightToLeft)

        v = QVBoxLayout(self)
        v.setContentsMargins(20, 18, 20, 16)
        v.setSpacing(12)

        t = QLabel('خواندن از نقشه')
        t.setStyleSheet('font-size:15px; font-weight:700;')
        v.addWidget(t)
        s = QLabel('نقشه‌ای را که در اتوکد باز است انتخاب کنید.')
        s.setObjectName('hint')
        v.addWidget(s)

        self.list = QListWidget()
        for d in docs:
            self.list.addItem('\u202A' + d + '\u202C')
            self.list.item(self.list.count() - 1).setData(Qt.UserRole, d)
        idx = 0
        for i in range(self.list.count()):
            if self.list.item(i).data(Qt.UserRole) == current:
                idx = i
        if self.list.count():
            self.list.setCurrentRow(idx)
        v.addWidget(self.list, 1)

        if not docs:
            empty = QLabel('هیچ نقشه‌ای در اتوکد باز نیست. اول نقشه را باز کنید.')
            empty.setObjectName('hint')
            v.addWidget(empty)

        hint = QLabel('پس از زدن دکمه، محدوده مورد نظر را در اتوکد انتخاب کنید و Enter بزنید. '
                      'اگر کل نقشه را می‌خواهید، از دکمه گوشه استفاده کنید.')
        hint.setObjectName('hint')
        hint.setWordWrap(True)
        v.addWidget(hint)

        row = QHBoxLayout()
        self.b_ok = QPushButton('خواندن محدوده انتخاب‌شده')
        self.b_ok.setObjectName('primary')
        self.b_ok.clicked.connect(self._pick)
        self.b_ok.setEnabled(bool(docs))
        b_cancel = QPushButton('انصراف')
        b_cancel.setObjectName('ghost')
        b_cancel.clicked.connect(self.reject)
        row.addWidget(self.b_ok)
        row.addStretch(1)
        b_all = QPushButton('کل نقشه')
        b_all.setObjectName('ghost')
        b_all.setToolTip('همه موجودیت‌های نقشه خوانده شود')
        b_all.clicked.connect(self._all)
        b_all.setEnabled(bool(docs))
        row.addWidget(b_all)
        row.addWidget(b_cancel)
        v.addLayout(row)

        self.scope = 'pick'

    def _pick(self):
        self.scope = 'pick'
        self.accept()

    def _all(self):
        self.scope = 'all'
        self.accept()

    def values(self):
        item = self.list.currentItem()
        doc = item.data(Qt.UserRole) if item else None
        return doc, self.scope


# --------------------------------------------------------------------------- #
#  main window
# --------------------------------------------------------------------------- #

class MemberCouplerDialog(QDialog):
    """Explicit selection and preview; existing drawing results stay untouched."""
    def __init__(self, win):
        super().__init__(win)
        self.win = win
        self.records = [None, None]
        self.setWindowTitle('محاسبه کوپلر دو عضو')
        self.setLayoutDirection(Qt.RightToLeft)
        self.resize(720, 540)
        layout = QVBoxLayout(self)
        hint = QLabel('دو سمت اتصال را به ترتیب انتخاب کنید: برای ستون و دیوار، پایین و بالا؛ برای تیر، دو سمت امتداد تیر. چند قطر را جداگانه بررسی کنید.')
        hint.setWordWrap(True)
        layout.addWidget(hint)
        row = QHBoxLayout()
        row.addWidget(QLabel('نوع داده انتخابی'))
        self.source = QComboBox()
        for label, value in (('متن و اتریبیوت', 'both'), ('فقط متن', 'text'), ('فقط اتریبیوت', 'attribute')):
            self.source.addItem(label, value)
        self.source.setCurrentIndex(max(0, self.source.findData(win.cfg.get('member_source', 'both'))))
        self.source.currentIndexChanged.connect(self.source_changed)
        row.addWidget(self.source)
        layout.addLayout(row)
        self.labels = []
        for side in range(2):
            line = QHBoxLayout()
            button = QPushButton('انتخاب سمت %s از نقشه' % ('اول / پایین' if side == 0 else 'دوم / بالا'))
            button.clicked.connect(lambda checked=False, i=side: self.pick(i))
            label = QLabel('انتخاب نشده')
            label.setWordWrap(True)
            self.labels.append(label)
            line.addWidget(button)
            line.addWidget(label, 1)
            layout.addLayout(line)
        terminal = QHBoxLayout()
        terminal.addWidget(QLabel('کوپلر انتهایی انتخابی از سمت اول'))
        self.end_count = QSpinBox()
        self.end_count.setRange(0, 9999)
        self.end_count.setToolTip('فقط تعداد تأییدشده را وارد کنید؛ صفر یعنی انتخاب نشده است.')
        terminal.addWidget(self.end_count)
        layout.addLayout(terminal)
        self.report = QTextBrowser()
        layout.addWidget(self.report, 1)
        self.end_count.valueChanged.connect(self.report.clear)
        actions = QHBoxLayout()
        preview = QPushButton('محاسبه و پیش‌نمایش')
        preview.clicked.connect(self.calculate)
        actions.addWidget(preview)
        export = QPushButton('ذخیره گزارش CSV')
        export.clicked.connect(self.export_report)
        actions.addWidget(export)
        close = QPushButton('بستن')
        close.clicked.connect(self.reject)
        actions.addWidget(close)
        layout.addLayout(actions)

    def source_changed(self):
        self.win.cfg['member_source'] = self.source.currentData()
        self.win._save_cfg()
        self.records = [None, None]
        for label in self.labels:
            label.setText('انتخاب نشده')
        self.report.clear()

    def pick(self, side):
        self.records[side] = None
        self.labels[side].setText('انتخاب نشده')
        self.report.clear()
        try:
            pythoncom.CoInitialize()
            app = acad.get_app(launch=False)
            self.hide()
            QApplication.processEvents()
            selected = acad.pick_member_data(app, self.source.currentData())
            records = [(member_couplers.parse_text(value) if kind == 'text'
                        else member_couplers.parse_attributes(value)) for kind, value in selected]
            def confirm_pair(text_index, block_index, row):
                self.show()
                dialog = QMessageBox(self)
                dialog.setWindowTitle('کنترل شمارش مشترک')
                dialog.setText('متن ردیف %s و بلوک ردیف %s · %s شاخه با قطر %s' %
                               (text_index + 1, block_index + 1, *row))
                dialog.setInformativeText('این دو مورد یک گروه را نشان می‌دهند؟ تصمیم فقط برای همین جفت اعمال می‌شود.')
                dialog.setDetailedText(str(selected[text_index][1]) + '\n' + str(selected[block_index][1]))
                shared = dialog.addButton('مشترک؛ یک بار بشمار', QMessageBox.ActionRole)
                independent = dialog.addButton('مستقل؛ جمع کن', QMessageBox.AcceptRole)
                retry = dialog.addButton('لغو انتخاب', QMessageBox.RejectRole)
                dialog.setDefaultButton(retry)
                dialog.exec()
                if dialog.clickedButton() == shared:
                    return True
                if dialog.clickedButton() == independent:
                    return False
                return None

            records = member_couplers.shared_representations(
                [kind for kind, _ in selected], records, confirm_pair)
            if records is None:
                return
            count, diameter = member_couplers.combine(records)
            self.records[side] = records
            self.labels[side].setText('%s شاخه، قطر %s — %s مورد' % (count, diameter, len(records)))
        except Exception as exc:
            QMessageBox.warning(self.win, 'انتخاب اطلاعات میلگرد', str(exc) or 'انتخاب لغو شد.')
        finally:
            self.show()
            self.raise_()
            self.activateWindow()

    def calculate(self):
        try:
            ends = self.end_count.value()
            first_count, _ = member_couplers.combine(self.records[0])
            if ends > first_count:
                raise ValueError('تعداد انتهایی از تعداد میلگردهای انتخاب‌شده سمت اول بیشتر است.')
            if self.records[1] is None and ends:
                _, size = member_couplers.combine(self.records[0])
                self.report.setPlainText('کوپلر انتهایی انتخابی\nقطر: %s\nتعداد: %s\nمحل استفاده با انتخاب کاربر تعیین شده است.' % (size, ends))
                return
            result = member_couplers.match_members(self.records[0], self.records[1])
            self.report.setPlainText(
                'نوع: %s\nقطر سمت اول: %s\nقطر سمت دوم: %s\nتعداد اتصال: %s\n'
                'بدون اتصال سمت اول: %s\nبدون اتصال سمت دوم: %s\n'
                'کوپلر انتهایی انتخابی، قطر %s: %s\n'
                'این پیش‌نمایش جدا از نتایج برداشت نقشه است.' % (
                    result['kind'], result['first_size'], result['second_size'], result['count'],
                    result['first_unmatched'], result['second_unmatched'], result['first_size'], ends))
        except (ValueError, TypeError) as exc:
            self.report.clear()
            QMessageBox.warning(self, 'اطلاعات ناکافی', str(exc) or 'هر دو سمت را انتخاب کنید.')

    def export_report(self):
        import csv
        report = self.report.toPlainText()
        if not report:
            QMessageBox.information(self, 'گزارش', 'ابتدا پیش‌نمایش را محاسبه کنید.')
            return
        dialog = QFileDialog(self, 'ذخیره گزارش')
        dialog.setAcceptMode(QFileDialog.AcceptSave)
        dialog.setNameFilter('CSV (*.csv)')
        dialog.setDefaultSuffix('csv')
        dialog.selectFile('member-report.csv')
        if dialog.exec() != QDialog.Accepted or not dialog.selectedFiles():
            return
        path = dialog.selectedFiles()[0]
        try:
            with open(path, 'w', encoding='utf-8-sig', newline='') as stream:
                csv.writer(stream).writerows([[line] for line in report.splitlines()])
        except OSError as exc:
            QMessageBox.warning(self, 'ذخیره گزارش', str(exc))


class MainWindow(QMainWindow):
    def __init__(self, office_theme=None):
        super().__init__()
        self.office_theme = office_theme
        QApplication.instance().setProperty("officeTheme", office_theme)
        self.setWindowTitle('FUD Cupler Thread')
        self.resize(1240, 940)
        self.setMinimumSize(1060, 700)
        self.setWindowIcon(self._make_icon())

        self.cfg = dict(engine.CFG_DEFAULT)
        self.shapes = shapes.load()
        self.res = None
        self.model = None
        self.drawing = ''
        self.skipped = 0
        self.scope = 'all'
        self.selected = 0
        self.busy = False

        self._load_cfg()
        self._build()
        self._settings_dialog = None
        self.help_dlg = None

        QTimer.singleShot(250, self.probe_connection)

    @property
    def dlg(self):
        if self._settings_dialog is None:
            self._settings_dialog = SettingsDialog(self)
            self._apply_cfg_to_form()
        return self._settings_dialog

    def _office_icons(self):
        from PySide6.QtSvg import QSvgRenderer
        from PySide6.QtGui import QIcon, QPainter, QPixmap
        icons = {
          "btn_read": "<svg width=\"24\" height=\"24\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M5 12h14\" /> <path d=\"M3 7v-2a2 2 0 0 1 2 -2h2\" /> <path d=\"M3 17v2a2 2 0 0 0 2 2h2\" /> <path d=\"M17 3h2a2 2 0 0 1 2 2v2\" /> <path d=\"M17 21h2a2 2 0 0 0 2 -2v-2\" /> </svg>",
          "btn_connect": "<svg width=\"24\" height=\"24\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 10h6M2 14h6M16 10h6M16 14h6\"/><rect x=\"7.7\" y=\"7.5\" width=\"8.6\" height=\"9\" rx=\"1.3\"/><path d=\"M10.5 8v8M13.5 8v8M4 10l2 4M18 10l2 4\"/></svg>",
          "btn_settings": "<svg width=\"24\" height=\"24\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M12 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M4 6l8 0\" /> <path d=\"M16 6l4 0\" /> <path d=\"M6 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M4 12l2 0\" /> <path d=\"M10 12l10 0\" /> <path d=\"M15 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M4 18l11 0\" /> <path d=\"M19 18l1 0\" /> </svg>",
          "btn_table": "<svg width=\"24\" height=\"24\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14\" /> <path d=\"M3 10h18\" /> <path d=\"M10 3v18\" /> </svg>",
          "btn_csv": "<svg width=\"24\" height=\"24\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2\" /> <path d=\"M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2\" /> <path d=\"M9 17v-5\" /> <path d=\"M12 17v-1\" /> <path d=\"M15 17v-3\" /> </svg>",
          "btn_xlsx": "<svg width=\"24\" height=\"24\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M14 3v4a1 1 0 0 0 1 1h4\" /> <path d=\"M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2\" /> <path d=\"M8 11h8v7h-8l0 -7\" /> <path d=\"M8 15h8\" /> <path d=\"M11 11v7\" /> </svg>"
}
        color = '#1559bc' if self.office_theme == 'light' else '#91c6ff'
        for name, svg in icons.items():
            button = getattr(self, name)
            ink = '#ffffff' if name == 'btn_read' else color
            renderer = QSvgRenderer(svg.replace('currentColor', ink).encode('utf-8'))
            if not renderer.isValid():
                continue
            picture = QPixmap(36, 36)
            picture.fill(Qt.transparent)
            painter = QPainter(picture)
            renderer.render(painter)
            painter.end()
            picture.setDevicePixelRatio(2)
            button.setIcon(QIcon(picture))

    def apply_office_theme(self, theme):
        if theme not in ('light', 'dark') or theme == self.office_theme:
            return
        old = self.office_theme
        self.office_theme = theme
        self._office_icons()
        app = QApplication.instance()
        app.setProperty('officeTheme', theme)
        app.setStyleSheet(office_style(QSS, theme))
        # The status and KPI widgets use inline semantic colors. Translate only
        # text colors, leaving fixed brand backgrounds and widget state intact.
        originals = ('#38bdf8', '#34d399', '#fbbf24', '#f472b6',
                     '#f87171', '#b9c7db', '#e7eefb')
        colors = {office_color(c, old).lower(): office_color(c, theme) for c in originals}
        for widget in app.allWidgets():
            style = widget.styleSheet()
            if not style or widget is self.page_scroll:
                continue
            changed = re.sub(r'(?i)((?<![-\w])color\s*:\s*)(#[0-9a-f]{6})',
                             lambda m: m.group(1) + colors.get(m.group(2).lower(), m.group(2)), style)
            if changed != style:
                widget.setStyleSheet(changed)
        self.page_scroll.setStyleSheet('QScrollArea { border: none; background: transparent; }')
        if self.res:
            self.populate()

    # ---------------- chrome ----------------
    def _make_icon(self):
        pm = QPixmap(64, 64)
        pm.fill(Qt.transparent)
        p = QPainter(pm)
        p.setRenderHint(QPainter.Antialiasing)
        g = QLinearGradient(0, 0, 64, 64)
        g.setColorAt(0, QColor('#0ea5e9'))
        g.setColorAt(1, QColor('#6366f1'))
        p.setBrush(g)
        p.setPen(Qt.NoPen)
        p.drawRoundedRect(QRectF(2, 2, 60, 60), 16, 16)
        p.setPen(QColor('#ffffff'))
        f = QFont('Segoe UI', 26)
        f.setBold(True)
        p.setFont(f)
        p.drawText(pm.rect(), Qt.AlignCenter, '◈')
        p.end()
        return QIcon(pm)

    def _build(self):
        root = QWidget()
        root.setObjectName('root')
        self.setCentralWidget(root)
        outer = QVBoxLayout(root)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        outer.addWidget(self._build_header())
        outer.addWidget(self._build_strip())

        page = QWidget()
        page.setObjectName('page')
        lay = QVBoxLayout(page)
        lay.setContentsMargins(26, 4, 26, 14)
        lay.setSpacing(16)
        lay.addWidget(self._panel_results(), 1)

        scroll = QScrollArea()
        self.page_scroll = scroll
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.NoFrame)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        scroll.setVerticalScrollBarPolicy(Qt.ScrollBarAsNeeded)
        scroll.setStyleSheet('QScrollArea { border: none; background: transparent; }' if self.office_theme else office_style('QScrollArea { border: none; background: #070b12; }'
                             'QScrollArea > QWidget > QWidget { background: #070b12; }', self.office_theme))
        scroll.setWidget(page)
        outer.addWidget(scroll, 1)

        bar = QFrame()
        bar.setFixedHeight(30)
        bl = QHBoxLayout(bar)
        bl.setContentsMargins(26, 0, 26, 6)
        self.status_lbl = QLabel('آماده')
        self.status_lbl.setObjectName('status')
        bl.addWidget(self.status_lbl)
        bl.addStretch(1)
        self.counts_lbl = QLabel('')
        self.counts_lbl.setObjectName('status')
        bl.addWidget(self.counts_lbl)
        outer.addWidget(bar)

        self.glow = None if self.office_theme else GlowOverlay(root)

    def _build_header(self):
        head = QFrame()
        h = QHBoxLayout(head)
        h.setContentsMargins(26, 18, 26, 6)
        h.setSpacing(12)

        txt = QVBoxLayout()
        txt.setSpacing(0)
        t = QLabel('کوپلر' if self.office_theme else 'FUD Cupler Thread')
        t.setObjectName('appTitle')
        t.setAlignment(Qt.AlignRight | Qt.AlignVCenter)
        s = QLabel('برداشت شاخه، سر رزوه و کوپلر از نقشه اتوکد')
        s.setObjectName('appSub')
        s.setAlignment(Qt.AlignRight | Qt.AlignVCenter)
        txt.addWidget(t)
        txt.addWidget(s)
        if self.office_theme:
            s.setVisible(False)
            t.setToolTip(s.text())
            h.setContentsMargins(14, 12, 14, 8)
            h.setSpacing(6)
        h.addLayout(txt, 1)

        self.btn_settings = QPushButton('تنظیمات')
        self.btn_settings.setObjectName('ghost')
        self.btn_settings.clicked.connect(self.open_settings)
        h.addWidget(self.btn_settings)

        self.btn_help = QPushButton('راهنما')
        self.btn_help.setObjectName('ghost')
        self.btn_help.clicked.connect(self.open_help)
        h.addWidget(self.btn_help)

        self.btn_connect = QPushButton('بررسی اتصال')
        self.btn_connect.setObjectName('ghost')
        self.btn_connect.clicked.connect(self.probe_connection)
        h.addWidget(self.btn_connect)

        self.btn_read = QPushButton('خواندن از نقشه')
        self.btn_read.setObjectName('primary')
        self.btn_read.setMinimumHeight(34)
        self.btn_read.clicked.connect(self.open_read)
        h.addWidget(self.btn_read)

        self.btn_xlsx = QPushButton('خروجی اکسل')
        self.btn_xlsx.setEnabled(False)
        self.btn_xlsx.clicked.connect(self.export_xlsx)
        h.addWidget(self.btn_xlsx)

        self.btn_csv = QPushButton('CSV')
        self.btn_csv.setObjectName('ghost')
        self.btn_csv.setEnabled(False)
        self.btn_csv.clicked.connect(self.export_csv)
        h.addWidget(self.btn_csv)

        self.btn_table = QPushButton('جدول در اتوکد')
        self.btn_table.setObjectName('ghost')
        self.btn_table.setToolTip('جدول برداشت را در نقطه‌ای که در اتوکد انتخاب می‌کنید رسم می‌کند')
        self.btn_table.setEnabled(False)
        self.btn_table.clicked.connect(self.export_acad_table)
        h.addWidget(self.btn_table)
        if self.office_theme:
            self._office_icons()
        return head

    def _build_strip(self):
        wrap = QWidget()
        h = QHBoxLayout(wrap)
        h.setContentsMargins(26, 0, 26, 10)

        box = QFrame()
        box.setObjectName('strip')
        bl = QHBoxLayout(box)
        bl.setContentsMargins(20, 10, 20, 10)
        bl.setSpacing(18)

        self.strip = {}
        for key, title, color in [('pieces', 'شاخه برش‌خورده', ACCENT),
                                  ('ends', 'سر رزوه‌شده', VIOLET),
                                  ('couplers', 'کوپلر', GREEN),
                                  ('cpl_end', 'کوپلر انتهایی', AMBER),
                                  ('cpl_mid', 'کوپلر میانی', '#7dd3fc')]:
            it = StatItem(title, color)
            self.strip[key] = it
            bl.addWidget(it)
            if key != 'cpl_mid':
                div = QLabel('|')
                div.setObjectName('stripDiv')
                bl.addWidget(div)
        bl.addStretch(1)

        self.conn_dot = QLabel('●  در حال بررسی اتوکد…')
        self.conn_dot.setObjectName('muted')
        bl.addWidget(self.conn_dot)

        h.addWidget(box)
        return wrap

    def _panel(self, num, title, subtitle, actions=None):
        panel = QFrame()
        panel.setObjectName('panel')
        v = QVBoxLayout(panel)
        v.setContentsMargins(0, 0, 0, 0)
        v.setSpacing(0)

        head = QWidget()
        h = QHBoxLayout(head)
        h.setContentsMargins(20, 14, 20, 6)
        h.setSpacing(12)
        badge = QLabel(num)
        badge.setObjectName('step')
        badge.setFixedSize(30, 30)
        badge.setAlignment(Qt.AlignCenter)
        h.addWidget(badge, 0, Qt.AlignTop)

        tbox = QVBoxLayout()
        tbox.setSpacing(1)
        t = QLabel(title)
        t.setObjectName('panelTitle')
        s = QLabel(subtitle)
        s.setObjectName('panelSub')
        s.setWordWrap(True)
        tbox.addWidget(t)
        tbox.addWidget(s)
        h.addLayout(tbox, 1)
        for w in (actions or []):
            h.addWidget(w, 0, Qt.AlignTop)
        v.addWidget(head)

        body = QWidget()
        b = QVBoxLayout(body)
        b.setContentsMargins(20, 6, 20, 16)
        b.setSpacing(10)
        v.addWidget(body)
        return panel, b

    # ---------------- panels ----------------
    def _panel_results(self):
        self.doc_lbl = QLabel('')
        self.doc_lbl.setObjectName('muted')
        self.doc_lbl.setMaximumWidth(380)
        self.doc_lbl.setToolTip('نقشه‌ای که خوانده شد')
        panel, body = self._panel(
            '۱', 'نتایج محاسبه',
            'جمع کل به تفکیک سایز — ملاک سفارش و کنترل.',
            [self.doc_lbl])

        self.member_bar = MemberBar(self.cfg.get('element', 'column_main'))
        self.member_bar.changed.connect(self.on_element_changed)
        body.addWidget(self.member_bar)

        match_button = QPushButton('محاسبه کوپلر از اطلاعات دو عضو')
        match_button.setObjectName('ghost')
        match_button.clicked.connect(lambda: MemberCouplerDialog(self).exec())
        body.addWidget(match_button)

        row = QHBoxLayout()
        row.setSpacing(10)
        self.kpi = {}
        for key, title, color in [('pieces', 'شاخه برش‌خورده', ACCENT),
                                  ('ends', 'سر رزوه‌شده', VIOLET),
                                  ('couplers', 'کوپلر', GREEN),
                                  ('marks', 'مارک‌ها', AMBER),
                                  ('length', 'طول کل (m)', PINK)]:
            card = KpiCard(title, color)
            self.kpi[key] = card
            row.addWidget(card, 1)
        body.addLayout(row)

        self.end_note = QLabel('')
        self.end_note.setObjectName('hint')
        self.end_note.setWordWrap(True)
        body.addWidget(self.end_note)

        self.tbl_sum = self._table(['سایز', 'مارک', 'شاخه', 'بدون رزوه', 'یک‌سر',
                                    'دو‌سر', 'سر رزوه', 'کوپلر', 'انتهایی', 'میانی',
                                    'طول (m)', 'شاخه نامشخص'])
        self.tbl_sum.setMinimumHeight(150)
        body.addWidget(self.tbl_sum)

        self.tabs = QTabWidget()
        self.tabs.setMinimumHeight(250)
        self.tbl_marks = self._table(['مارک', 'سایز', 'شکل', 'طول (m)', 'شاخه',
                                      'بدون رزوه', 'یک‌سر', 'دو‌سر', 'سر رزوه',
                                      'کوپلر', 'انتهایی', 'میانی', 'منبع', 'شاخه نامشخص'])
        self.tbl_cpl = self._table(['#', 'شیت', 'مارک', 'سایز', 'نوع', 'شکل',
                                    'X', 'Y', 'طرف'])
        self.tbl_cpl.setIconSize(QSize(46, 26))
        self.tbl_sheets = self._table(['شیت', 'مارک', 'شاخه', 'بدون رزوه', 'یک‌سر',
                                       'دو‌سر', 'سر رزوه', 'کوپلر', 'شاخه نامشخص'])
        self.tbl_threads = self._table(['مارک', 'سایز', 'شکل', 'شیت', 'شاخه',
                                        'سر قطعی در هر شاخه', 'سر نامشخص در هر شاخه', 'سر اول', 'سر دوم',
                                        'حباب X', 'حباب Y', 'سر اول X', 'سر اول Y', 'سر دوم X', 'سر دوم Y'])
        for w, name in ((self.tbl_marks, 'ریز مارک‌ها'),
                        (self.tbl_cpl, 'هندسه کوپلرها'),
                        (self.tbl_sheets, 'تفکیک شیت'),
                        (self.tbl_threads, 'بررسی رزوه‌ها')):
            page = QWidget()
            v = QVBoxLayout(page)
            v.setContentsMargins(8, 8, 8, 8)
            if w is self.tbl_cpl:
                v.addWidget(self._cpl_legend())
            if w is self.tbl_threads:
                action = QPushButton('تأیید تعداد سر رزوه ردیف انتخابی')
                action.clicked.connect(self.review_thread_row)
                v.addWidget(action)
                w.cellDoubleClicked.connect(self.review_thread_row)
            v.addWidget(w)
            self.tabs.addTab(page, name)
        body.addWidget(self.tabs, 1)
        self.results_panel = panel
        return panel

    # ---------------- helpers ----------------
    def _cpl_legend(self):
        wrap = QWidget()
        h = QHBoxLayout(wrap)
        h.setContentsMargins(0, 0, 0, 0)
        h.setSpacing(10)
        self.leg = {}
        for kind, color in (('end', AMBER), ('mid', '#7dd3fc')):
            card = ShapeCard(shapes.TITLES[kind], color)
            self.leg[kind] = card
            h.addWidget(card, 1)
        return wrap

    def _table(self, headers):
        t = QTableWidget(0, len(headers))
        t.setHorizontalHeader(ReportHeader(t))
        t.setHorizontalHeaderLabels(headers)
        t.verticalHeader().setVisible(False)
        t.setAlternatingRowColors(True)
        t.setEditTriggers(QAbstractItemView.NoEditTriggers)
        t.setSelectionBehavior(QAbstractItemView.SelectRows)
        t.setShowGrid(False)
        hh = t.horizontalHeader()
        hh.setSectionResizeMode(QHeaderView.ResizeToContents)
        hh.setMinimumSectionSize(105)
        hh.setHighlightSections(False)
        hh.setMouseTracking(False)
        hh.viewport().setMouseTracking(False)
        hh.viewport().setAttribute(Qt.WidgetAttribute.WA_Hover, False)
        hh.viewport().setAutoFillBackground(True)
        if self.office_theme:
            t.setHorizontalScrollMode(QAbstractItemView.ScrollPerPixel)
        hh.setStretchLastSection(bool(self.office_theme))
        t.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Expanding)
        t.viewport().setAutoFillBackground(True)
        t.setFrameShape(QFrame.NoFrame)
        return t

    def status(self, text):
        self.status_lbl.setText(text)

    # ---------------- dialogs ----------------
    def open_read(self):
        info = acad.quick_probe()
        if not info.get('ok'):
            QMessageBox.warning(
                self, 'اتصال به اتوکد',
                'اتوکد باز نیست یا برنامه به آن دسترسی ندارد.\n'
                'اول اتوکد را باز کنید و نقشه را لود کنید.')
            self.status('اتوکد باز نیست')
            return
        self.docs = info.get('documents') or []
        dlg = ReadDialog(self, self.docs, info.get('drawing') or '')
        if dlg.exec() == QDialog.Accepted:
            doc, scope = dlg.values()
            self.start_scan(scope, doc)

    def open_settings(self):
        self._refresh_shapes()
        self.dlg.show()
        self.dlg.raise_()
        self.dlg.activateWindow()

    # ---------------- coupler shapes ----------------
    def _shape_rec(self, kind):
        return (self.shapes or {}).get(kind) or {}

    def _refresh_shapes(self):
        d = getattr(self, 'dlg', None)
        if d is None or not getattr(d, 'shape_rows', None):
            return
        for kind, row in d.shape_rows.items():
            rec = self._shape_rec(kind)
            row['thumb'].setPixmap(shapes.pixmap(rec, 184, 92, bg='#070b12'))
            if rec.get('ents') or rec.get('image'):
                names = rec.get('names') or ([rec['name']] if rec.get('name') else [])
                if names:
                    nm = names[0] + ('  +%d' % (len(names) - 1) if len(names) > 1 else '')
                else:
                    nm = 'فراخوانی از اتوکد'
                parts = [nm]
                if rec.get('ents'):
                    parts.append('%d جزء' % len(rec['ents']))
                if rec.get('image'):
                    parts.append('تصویر')
                row['info'].setText('  ·  '.join(parts))
            else:
                row['info'].setText('معرفی نشده — از اتوکد یا از بلاک‌های نقشه انتخاب کنید')
            chk = row['chk']
            slot = 'coupler_block_end' if kind == 'end' else 'coupler_block_mid'
            joined = ','.join(rec.get('names') or ([rec['name']] if rec.get('name') else []))
            chk.blockSignals(True)
            chk.setEnabled(bool(joined))
            chk.setChecked(bool(joined) and self.cfg.get(slot) == joined)
            chk.blockSignals(False)

    def on_shape_use_toggled(self):
        pass

    def _apply_shape(self, kind, sh):
        import base64
        encoded = sh.pop('_preview_png', None)
        rec = shapes.store(kind, sh)
        if encoded:
            pm = QPixmap()
            if pm.loadFromData(base64.b64decode(encoded), 'PNG'):
                rec = shapes.store_image(kind, pm)
        self.shapes = shapes.load()
        self._refresh_shapes()
        self.status('شکل %s ذخیره شد — %d جزء' % (shapes.TITLES[kind],
                                                 len(rec.get('ents') or [])))
        if self.res:
            self.populate()

    def pick_shape(self, kind):
        try:
            pythoncom.CoInitialize()
            app = acad.get_app(launch=False)
        except Exception:
            QMessageBox.warning(self.dlg, 'اتصال به اتوکد',
                                'اتوکد باز نیست یا دسترسی به آن ممکن نشد.\n'
                                'اول اتوکد را باز کنید و نقشه را لود کنید.')
            return
        ask = PickShapeDialog(self.dlg, kind)
        if ask.exec() != QDialog.Accepted:
            self.status('فراخوانی از اتوکد لغو شد')
            return
        self.dlg.hide()
        self.status('در اتوکد بلاک را انتخاب کنید و Enter بزنید…')
        QApplication.processEvents()
        try:
            sh = acad.pick_shape(app)
        except Exception as exc:                       # noqa: BLE001
            self.dlg.show()
            QMessageBox.warning(self.dlg, 'انتخاب بلاک',
                                str(exc) or 'انتخاب انجام نشد یا لغو شد.')
            return
        self.dlg.show()
        self.dlg.raise_()
        self._apply_shape(kind, sh)
        if not self._shape_rec(kind).get('image'):
            QMessageBox.warning(self.dlg, 'تصویر بلاک',
                                'هندسه ثبت شد، اما تصویر واقعی بلاک ذخیره نشد. '
                                'یک بلاک را به‌تنهایی انتخاب کنید یا تصویر را دستی ثبت کنید.')

    def shape_image(self, kind, mode):
        if mode == 'clip':
            img = QApplication.clipboard().image()
            if img.isNull():
                QMessageBox.information(
                    self.dlg, 'تصویر از کلیپ‌بورد',
                    'کلیپ‌بورد تصویری ندارد.\nبا Start + Shift + S یک اسکرین‌شات ناحیه‌ای '
                    'بگیرید و بعد این دکمه را بزنید.')
                return
            pm = QPixmap.fromImage(img)
        else:
            path, _ = QFileDialog.getOpenFileName(
                self.dlg, 'انتخاب تصویر شکل', '', 'تصویر (*.png *.jpg *.jpeg *.bmp)')
            if not path:
                return
            pm = QPixmap(path)
            if pm.isNull():
                QMessageBox.warning(self.dlg, 'تصویر', 'فایل تصویر خوانده نشد.')
                return
        rec = shapes.store_image(kind, pm)
        self.shapes = shapes.load()
        self._refresh_shapes()
        self.status('تصویر %s ثبت شد' % shapes.TITLES[kind])
        if self.res:
            self.populate()

    def pick_shape_block(self, kind):
        try:
            pythoncom.CoInitialize()
            app = acad.get_app(launch=False)
            names = acad.list_blocks(app)
        except Exception:                              # noqa: BLE001
            QMessageBox.warning(self.dlg, 'اتصال به اتوکد',
                                'برای خواندن بلاک‌ها باید اتوکد باز باشد.')
            return
        if not names:
            QMessageBox.information(self.dlg, 'بلاک‌ها', 'هیچ بلاکی در نقشه پیدا نشد.')
            return
        rec = self._shape_rec(kind)
        dlg = ShapeGallery(self.dlg, app, names, kind, rec.get('name', ''))
        if dlg.exec() != QDialog.Accepted:
            return
        chosen = dlg.selected()
        if not chosen:
            QMessageBox.information(self.dlg, 'انتخاب بلاک', 'هیچ بلاکی تیک نخورده است.')
            return
        got = []
        for nm in chosen:
            try:
                got.append(acad.shape_from_block(app, nm))
            except Exception:                          # noqa: BLE001
                continue
        if not got:
            QMessageBox.warning(self.dlg, 'خواندن بلاک',
                                'هیچ‌کدام از بلاک‌های انتخاب‌شده شکل قابل‌خواندنی نداشتند.')
            return
        sh = dict(got[0])
        sh['names'] = chosen
        image = acad.preview_existing_block(app, sh.get('name', ''))
        if image:
            sh['_preview_png'] = image
        self._apply_shape(kind, sh)
        if not self._shape_rec(kind).get('image'):
            QMessageBox.warning(self.dlg, 'تصویر بلاک',
                                'هندسه ثبت شد، اما تصویر واقعی بلاک ذخیره نشد؛ '
                                'وجود نمونه بلاک در نقشه را بررسی کنید یا تصویر را دستی ثبت کنید.')

    def clear_shape(self, kind):
        shapes.clear(kind)
        self.shapes = shapes.load()
        slot = 'coupler_block_end' if kind == 'end' else 'coupler_block_mid'
        self.cfg[slot] = ''
        self._save_cfg()
        self._refresh_shapes()
        if self.res:
            self.populate()

    def open_help(self):
        if self.help_dlg is None:
            dlg = QDialog(self)
            dlg.setWindowTitle('راهنما و روش محاسبه')
            dlg.resize(820, 680)
            dlg.setLayoutDirection(Qt.RightToLeft)
            v = QVBoxLayout(dlg)
            v.setContentsMargins(16, 14, 16, 12)
            self.help = QTextBrowser()
            self.help.setOpenExternalLinks(False)
            v.addWidget(self.help)
            b = QPushButton('بستن')
            b.clicked.connect(dlg.accept)
            v.addWidget(b, 0, Qt.AlignLeft)
            self.help_dlg = dlg
        self._fill_help()
        self.help_dlg.show()
        self.help_dlg.raise_()
        self.help_dlg.activateWindow()

    # ---------------- config ----------------
    @staticmethod
    def _settings_store():
        from PySide6.QtCore import QSettings
        profile = os.environ.get('DM_COUPLER_PROFILE')
        if not profile:
            return QSettings('FUD', 'CuplerThread')
        return QSettings(os.path.join(profile, 'settings.ini'), QSettings.IniFormat)

    def _load_cfg(self):
        try:
            from PySide6.QtCore import QSettings
            s = self._settings_store()
            # The original named constructor uses the Windows registry even in INI mode.
            seed = os.environ.get('DM_COUPLER_PROFILE') and not s.childGroups()
            if seed:
                s = QSettings('FUD', 'CuplerThread')
            for k in self.cfg:
                v = s.value('cfg/' + k)
                if v is not None:
                    if isinstance(self.cfg[k], bool):
                        self.cfg[k] = str(v).lower() in ('true', '1')
                    elif isinstance(self.cfg[k], int):
                        self.cfg[k] = int(v)
                    elif isinstance(self.cfg[k], float):
                        self.cfg[k] = float(v)
                    else:
                        self.cfg[k] = str(v)
            # نسخه ۱ روش «سر رزوه ÷ ۲» را پیش‌فرض داشت؛ از نسخه ۲ روش نمادها مرجع است
            if s.value('cfg/cfg_version') is None:
                self.cfg['coupler_mode'] = 'symbols'
                self.cfg['cfg_version'] = 2
                seed = True
            if seed:
                self._save_cfg()
        except Exception:
            pass

    def _save_cfg(self):
        try:
            s = self._settings_store()
            for k, v in self.cfg.items():
                s.setValue('cfg/' + k, v)
        except Exception:
            pass

    def _apply_cfg_to_form(self):
        d = self.dlg
        d.f_bubble.setText(self.cfg['bubble_block'])
        d.f_coupler.setText(self.cfg['coupler_block'])
        d.f_mesh.setCurrentIndex(1 if int(self.cfg['mesh']) == 2 else 0)
        d.f_sheet.setCurrentIndex({'title': 0, 'band': 1, 'off': 2}.get(self.cfg['sheet_mode'], 0))
        d.f_band.setValue(float(self.cfg['band_height']))
        d.f_onesided.setCurrentIndex(1 if self.cfg.get('count_one_sided') else 0)
        d.f_cmode.setCurrentIndex(1 if self.cfg.get('coupler_mode') == 'ends' else 0)
        self.member_bar.set_key(self.cfg.get('element', 'column_main'))
        rules = engine.parse_rules(self.cfg)
        for key, chk in getattr(d, 'rule_widgets', {}).items():
            r = rules.get(key) or {}
            chk.setChecked(bool(r.get('end')))
        self._refresh_shapes()

    def _read_form(self):
        d = self.dlg
        self.cfg['bubble_block'] = d.f_bubble.text().strip() or 'BUBLE-SE'
        self.cfg['coupler_block'] = d.f_coupler.text().strip() or 'coopler-det'
        self.cfg['mesh'] = 2 if d.f_mesh.currentIndex() == 1 else 1
        self.cfg['sheet_mode'] = ['title', 'band', 'off'][d.f_sheet.currentIndex()]
        self.cfg['band_height'] = d.f_band.value()
        self.cfg['count_one_sided'] = d.f_onesided.currentIndex() == 1
        self.cfg['coupler_mode'] = 'ends' if d.f_cmode.currentIndex() == 1 else 'symbols'
        self.cfg['element'] = self.member_bar.key
        over = {}
        for key, chk in getattr(d, 'rule_widgets', {}).items():
            over[key] = {'end': chk.isChecked()}
        self.cfg['rule_overrides'] = json.dumps(over, ensure_ascii=False) if over else ''
        for kind, chk in getattr(d, 'chk_use', {}).items():
            rec = (self.shapes or {}).get(kind) or {}
            slot = 'coupler_block_end' if kind == 'end' else 'coupler_block_mid'
            names = rec.get('names') or ([rec['name']] if rec.get('name') else [])
            self.cfg[slot] = ','.join(names) if chk.isChecked() else ''

    def apply_settings(self):
        self._read_form()
        self._save_cfg()
        self.dlg.accept()
        if self.model:
            self.res = engine.analyze(self.model, self.cfg)
            self.populate()
            self.status('تنظیمات ذخیره شد و نتایج به‌روز شد')
        else:
            self.status('تنظیمات ذخیره شد')

    def reset_settings(self):
        self.cfg = dict(engine.CFG_DEFAULT)
        self._apply_cfg_to_form()
        self._save_cfg()
        self.status('تنظیمات به پیش‌فرض برگشت')

    # ---------------- connection ----------------
    def probe_connection(self):
        self.btn_connect.setEnabled(False)
        self.status('در حال بررسی اتوکد…')
        QApplication.processEvents()
        info = acad.quick_probe()
        self.btn_connect.setEnabled(True)
        self.docs = info.get('documents') or []
        if info.get('ok'):
            n = len(self.docs)
            self.conn_dot.setText('●  متصل به اتوکد — %d نقشه باز' % n if n else
                                  '●  متصل به اتوکد')
            self.conn_dot.setStyleSheet(office_recolor('color: #34d399; font-size: 11px;', self.office_theme))
            self.status('اتوکد پیدا شد — «خواندن از نقشه» را بزنید')
        else:
            self.conn_dot.setText('●  اتوکد باز نیست')
            self.conn_dot.setStyleSheet(office_recolor('color: #f87171; font-size: 11px;', self.office_theme))
            self.status('اتوکد باز نیست. برنامه اتوکد را اجرا کنید و نقشه را باز کنید.')

    # ---------------- scan ----------------
    def start_scan(self, scope='all', doc_name=None):
        if self.busy:
            return
        self._read_form()
        self._save_cfg()

        self.busy = True
        self.scope = scope
        for b in (self.btn_read, self.btn_xlsx, self.btn_csv):
            b.setEnabled(False)
        self.btn_read.setText('در حال خواندن…')
        self.status('اتصال به اتوکد…')
        QApplication.processEvents()

        try:
            pythoncom.CoInitialize()
            app = acad.get_app(launch=False)

            if scope == 'pick':
                doc = acad._find_doc(app, doc_name)
                if not acad.has_pickfirst(doc):
                    self.status('در اتوکد محدوده را انتخاب کنید و Enter بزنید…')
                    QApplication.processEvents()

            QApplication.setOverrideCursor(Qt.WaitCursor)
            model = acad.read_model(app, self.cfg, doc_name, self._progress, None, scope)
            self.skipped = int(model.get('skipped') or 0)
            self.selected = int(model.get('selected') or 0)
            self.model = model
            res = engine.analyze(model, self.cfg)
            self.on_done(res, model.get('drawing', ''))
        except Exception as exc:                       # noqa: BLE001
            self.on_fail(str(exc) or exc.__class__.__name__)
        finally:
            self.busy = False
            QApplication.restoreOverrideCursor()
            self.btn_read.setEnabled(True)
            self.btn_read.setText('خواندن از نقشه')
            if self.res:
                self.btn_xlsx.setEnabled(True)
                self.btn_csv.setEnabled(True)

    def on_element_changed(self, key):
        self.cfg['element'] = key
        self._save_cfg()
        label = engine.element_label(key)
        if not self.model:
            self.status('عضو: %s  ·  منتظر برداشت' % label)
            return
        try:
            self.res = engine.analyze(self.model, self.cfg)
            self.populate()
            self.status('عضو: %s  ·  جدول‌ها به‌روز شد' % label)
        except Exception as exc:                       # noqa: BLE001
            self.status('خطا در محاسبه مجدد: %s' % exc)

    def _progress(self, text):
        # safe to pump here: these calls sit between stages, never inside a
        # COM loop (re-entrancy there makes AutoCAD drop attribute reads)
        self.status(text)
        QApplication.processEvents()

    def on_fail(self, message):
        self.status('خطا: ' + message)
        QMessageBox.warning(self, 'برداشت انجام نشد', message)

    def on_done(self, res, drawing):
        self.res = res
        self.drawing = drawing or ''
        self.btn_xlsx.setEnabled(True)
        self.btn_csv.setEnabled(True)
        self.btn_table.setEnabled(True)
        self.populate()
        if self.skipped:
            QMessageBox.information(
                self, 'هشدار',
                '%d حباب بدون اتریبیوت خوانده شد و در جمع نیامده است.\n'
                'یک بار دیگر «خواندن از نقشه» را بزنید؛ اگر تکرار شد، نقشه را در اتوکد '
                'ذخیره و دوباره باز کنید.' % self.skipped)
        t = res['totals']
        extra = ('  ·  محدوده انتخابی (%s موجودیت)' % '{:,}'.format(self.selected)
                 if self.scope == 'pick' else '  ·  کل نقشه')
        extra += '  ·  %s' % engine.element_label(self.cfg.get('element'))
        _un = len(res.get('unresolved') or [])
        if _un:
            extra += '  ·  %d حباب بدون لیدر (قاعده شکل)' % _un
        if any(m.get('length_missing') for m in res['marks']):
            extra += '  ·  هشدار: طول کل ناقص است'
        self.status('برداشت کامل شد — %s شاخه، %s سر رزوه، %s کوپلر%s' % (
            '{:,}'.format(t['pieces']), '{:,}'.format(t['ends']),
            '{:,}'.format(t['couplers']), extra))

    # ---------------- populate ----------------
    def populate(self):
        res = self.res
        t = res['totals']
        mesh_txt = 'دو شبکه' if int(self.cfg['mesh']) == 2 else 'یک شبکه'

        self.doc_lbl.setText('\u202A' + (self.drawing or '—') + '\u202C')
        self.strip['pieces'].set('{:,}'.format(t['pieces']))
        self.strip['ends'].set('{:,}'.format(t['ends']))
        self.strip['couplers'].set('{:,}'.format(t['couplers']))
        self.strip['cpl_end'].set('{:,}'.format(t.get('cpl_end', 0)))
        self.strip['cpl_mid'].set('{:,}'.format(t.get('cpl_mid', 0)))

        self.kpi['pieces'].set('{:,}'.format(t['pieces']), 'N × TN · ' + mesh_txt)
        self.kpi['ends'].set('{:,}'.format(t['ends']), 'سرهای قطعی · %s سر نامشخص' % '{:,}'.format(t['thread_unknown']))
        _os = len(res.get('one_sided') or [])
        _mode = self.cfg.get('coupler_mode', 'symbols')
        _names = {'symbols': 'نماد × تعداد مارک', 'ends': 'روش قبلی شمارش کوپلر'}
        _others = {'symbols': t.get('couplers_ends', 0), 'ends': t.get('couplers_symbols', 0)}
        _sub = '%s · روش دیگر: %s' % (_names.get(_mode, _mode),
                                     '{:,}'.format(_others.get(_mode, 0)))
        if _os:
            _sub += ' · %s تک‌طرف' % '{:,}'.format(_os)
        self.kpi['couplers'].set('{:,}'.format(t['couplers']), _sub)
        _un = len(res.get('unresolved') or [])
        self.kpi['marks'].set('{:,}'.format(t['marks']),
                              '%d نماد کوپلر · %s%s' % (
                                  res['counts']['couplers'],
                                  'انتخابی' if self.scope == 'pick' else 'کل نقشه',
                                  (' · %d بدون هندسه' % _un) if _un else ''))
        length_note = 'متر · طول برخی شاخه‌ها نامشخص است' if any(m.get('length_missing') for m in res['marks']) else 'متر'
        self.kpi['length'].set('{:,}'.format(t['length']), length_note)

        label = res.get('element_label') or engine.element_label(self.cfg.get('element'))
        if res.get('end_allowed', True):
            self.end_note.setText(
                'عضو: %s — تفکیک انتهایی/میانی بر پایه هم‌راستایی میلگردها و بلوک معرفی‌شده '
                'انجام می‌شود. ملاک قطعی خرید، ستون «کوپلر» است.' % label)
        elif res.get('element') in ('foundation_main', 'foundation_retro'):
            self.end_note.setText(
                '%s: کوپلر انتهایی تعریف نمی‌شود (جای خم ابتدای میلگرد عمودی است)، '
                'پس همه کوپلرها میانی‌اند.' % label)
        else:
            self.end_note.setText(
                '%s: مثل فونداسیون اصلی، کوپلر انتهایی ندارد و همه کوپلرها میانی‌اند.' % label)

        if res.get('conflicts') and res.get('element') == 'foundation_retro':
            self.end_note.setText(
                self.end_note.text() + '  %d مارک اختلاف بین اتریبیوت و هندسه دارد '
                '(⚠ در ستون منبع).' % res['conflicts'])
        if t['thread_unknown']:
            self.end_note.setText(self.end_note.text() +
                '  %s سر رزوه نامشخص است؛ جمع شامل موارد دارای شاهد و تأیید کاربر است. شاخه نامشخص ممکن است یک سر دارای شاهد داشته باشد. جزئیات در «بررسی رزوه‌ها» است.' %
                '{:,}'.format(t['thread_unknown']))
        if res.get('element') == 'foundation_retro' and self.scope != 'pick':
            self.end_note.setText(self.end_note.text() + '  محدوده برداشت کل نقشه است؛ برای تقویتی محدوده آن را انتخاب کنید.')
        if int(self.cfg.get('mesh', 1)) == 2:
            self.end_note.setText(
                self.end_note.text() + '  ضریب شبکه روی ۲ است؛ همه اعداد دو برابر شده‌اند '
                '(اگر نقشه یک شبکه است، در تنظیمات ۱ بگذارید).')

        for kind in shapes.KINDS:
            card = self.leg[kind]
            rec = self._shape_rec(kind)
            card.thumb.setPixmap(shapes.pixmap(rec, 104, 58))
            card.n.setText('{:,}'.format(t.get('cpl_end' if kind == 'end' else 'cpl_mid', 0)))
            card.s.setText(rec.get('name') or ('انتخاب از اتوکد' if rec.get('ents')
                                               else 'شکل معرفی نشده'))

        tbl = self.tbl_sum
        tbl.setRowCount(len(res['sizes']) + 1)
        for r, s in enumerate(res['sizes']):
            vals = ['Ø%d' % s['size'] if s['size'] else '—', s['marks'], s['pieces'],
                    s['e0'], s['e1'], s['e2'], s['ends'], s['couplers'],
                    s.get('cpl_end', 0), s.get('cpl_mid', 0), s['length'], s['uncertain_pieces']]
            self._fill_row(tbl, r, vals)
            self._tint(tbl, r, 6, VIOLET)
            self._tint(tbl, r, 7, GREEN)
            self._tint(tbl, r, 8, AMBER)
            self._tint(tbl, r, 9, '#7dd3fc')
        r = len(res['sizes'])
        self._fill_row(tbl, r, ['جمع کل', t['marks'], t['pieces'], t['e0'], t['e1'],
                                t['e2'], t['ends'], t['couplers'],
                                t.get('cpl_end', 0), t.get('cpl_mid', 0),
                                t['length'], t['uncertain_pieces']], bold=True)
        tbl.setFixedHeight(40 + 34 * (len(res['sizes']) + 1))

        self.refresh_marks()
        self.refresh_couplers()
        self.refresh_sheets()
        self.refresh_threads()

        _os = len(res.get('one_sided') or [])
        self.counts_lbl.setText('%d حباب · %d کوپلر%s · %d میلگرد · %d لیدر' % (
            res['counts']['bubbles'], res['counts']['couplers'],
            (' (%d تک‌طرف)' % _os) if _os else '',
            res['counts']['bars'], res['counts']['leaders']))

    def _fill_row(self, tbl, row, vals, bold=False):
        for c, v in enumerate(vals):
            text = '{:,}'.format(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else str(v)
            item = QTableWidgetItem(text)
            item.setTextAlignment(Qt.AlignCenter)
            if bold:
                f = item.font()
                f.setBold(True)
                item.setFont(f)
            tbl.setItem(row, c, item)

    def _tint(self, tbl, row, col, color):
        item = tbl.item(row, col)
        if item:
            item.setForeground(QColor(office_color(color, self.office_theme)))

    def refresh_marks(self):
        if not self.res:
            return
        marks = self.res['marks']
        tbl = self.tbl_marks
        tbl.setRowCount(len(marks))
        for r, m in enumerate(marks):
            src = 'نیاز به بررسی' if m['uncertain_pieces'] else 'شاهد اتصال / شکل'
            if m.get('reviewed'):
                src += ' · تأیید کاربر'
            if m.get('conflict'):
                src += ' \u26a0'
            vals = [m['pos'], 'Ø%d' % m['size'] if m['size'] else '—', m['shape'] or '—',
                    engine.mark_length_display(m), m['pieces'],
                    m['e0'] or '·', m['e1'] or '·', m['e2'] or '·',
                    m['ends'], m['couplers'], m.get('cpl_end') or '·',
                    m.get('cpl_mid') or '·', src, m['uncertain_pieces']]
            self._fill_row(tbl, r, vals)
            self._tint(tbl, r, 8, VIOLET)
            self._tint(tbl, r, 9, GREEN)
            self._tint(tbl, r, 10, AMBER)
            self._tint(tbl, r, 11, '#7dd3fc')
            if m['src'] != 'geom':
                self._tint(tbl, r, 12, AMBER if m['src'] == 'shape' else '#f87171')

    def refresh_couplers(self):
        if not self.res:
            return
        rows = self.res['couplers']
        tbl = self.tbl_cpl
        tbl.setRowCount(len(rows))
        tbl.verticalHeader().setDefaultSectionSize(28)
        rec_end = self._shape_rec('end')
        rec_mid = self._shape_rec('mid')
        icon_end = QIcon(shapes.icon(rec_end)) if rec_end.get('ents') else QIcon()
        icon_mid = QIcon(shapes.icon(rec_mid)) if rec_mid.get('ents') else QIcon()
        for r, c in enumerate(rows):
            kind = c.get('kind', '—')
            vals = [c['i'], c['sheet'], c['pos'] or '—',
                    'Ø%d' % c['size'] if c['size'] else '—',
                    kind, '', '%.2f' % c['x'], '%.2f' % c['y'], c.get('sides', 2)]
            self._fill_row(tbl, r, vals)
            cell = tbl.item(r, 5)
            if cell is not None:
                cell.setIcon(icon_end if kind == 'انتهایی' else icon_mid)
            self._tint(tbl, r, 4, AMBER if kind == 'انتهایی' else '#7dd3fc')
            if c.get('sides', 2) < 2:
                self._tint(tbl, r, 8, AMBER)

    def refresh_sheets(self):
        if not self.res:
            return
        rows = [s for s in self.res['sheets'] if s['pieces']]
        rows.sort(key=lambda s: s['name'])
        tbl = self.tbl_sheets
        tbl.setRowCount(len(rows))
        for r, s in enumerate(rows):
            vals = [s['name'], s['marks'], s['pieces'], s['e0'], s['e1'], s['e2'],
                    s['ends'], s['couplers'], s['uncertain_pieces']]
            self._fill_row(tbl, r, vals)
            self._tint(tbl, r, 6, VIOLET)
            self._tint(tbl, r, 7, GREEN)

    def review_thread_row(self, *args):
        index = self.tbl_threads.currentRow()
        rows = self.res.get('thread_review', []) if self.res else []
        if not 0 <= index < len(rows):
            self.status('ابتدا یک ردیف از جدول بررسی رزوه‌ها انتخاب کنید.')
            return
        row = rows[index]
        menu = QMenu(self)
        low = row.get('observed', row['confirmed'])
        actions = {menu.addAction(f"{n} سر در هر شاخه · {n * row['pieces']} سر برای همین ردیف"): n
                   for n in range(low, 3)}
        if row.get('reviewed'):
            actions[menu.addAction('بازگشت به تشخیص نقشه')] = None
        chosen = menu.exec(QCursor.pos())
        if chosen not in actions:
            return
        engine.review_threads(self.res, row, actions[chosen])
        self.populate()
        self.tbl_threads.selectRow(index)
        self.status('تعداد در گزارش جاری اعمال شد. برداشت مجدد تأییدها را پاک می‌کند.')

    def refresh_threads(self):
        rows = self.res.get('thread_review', []) if self.res else []
        self.tbl_threads.setRowCount(len(rows))
        labels = {'connected': 'اتصال دوطرفه', 'one-sided': 'نماد تک‌طرف', 'unknown': 'بدون شاهد', 'ambiguous': 'انتساب مبهم', 'shape-conflict': 'تعارض با شکل'}
        for i, row in enumerate(rows):
            evidence = [labels.get(v, v) for v in row['evidence']]
            if row.get('reviewed'):
                evidence = ['تأیید کاربر · ' + label for label in evidence]
            bar = row.get('bar') or []
            ends = list(bar[0]) + list(bar[-1]) if bar else ['—'] * 4
            self._fill_row(self.tbl_threads, i, [row['pos'], row['size'] or '—', row['shape'], row['sheet'],
                row['pieces'], row['confirmed'], row['unknown'], evidence[0], evidence[1],
                '%.2f' % row['x'], '%.2f' % row['y']] + [round(v, 2) if isinstance(v, (int, float)) else v for v in ends])

    # ---------------- help ----------------
    def _fill_help(self):
        res = self.res
        if not res:
            self.help.setHtml(
                '<div style="direction:rtl;font-family:Segoe UI;color:#a9b6cc">'
                '<p>هنوز برداشتی انجام نشده است.</p>'
                '<p>نقشه را در اتوکد باز کنید و «خواندن از نقشه» را بزنید.</p></div>')
            return
        t = res['totals']
        c = res['counts']
        mesh = '۲ شبکه (بالا + پایین)' if int(self.cfg['mesh']) == 2 else '۱ شبکه'
        element = engine.element_label(self.cfg.get('element'))
        if res.get('end_allowed', True):
            end_note = ('کوپلر انتهایی جای خم ابتدای میلگرد عمودی می‌نشیند؛ برای همین در '
                        'میلگرد ریشه ستون و دیوار برشی، و همچنین کمرکش معنی دارد.')
        else:
            end_note = ('در فونداسیون و تیر چنین خمی وجود ندارد، پس همه کوپلرها میانی‌اند و '
                        'ستون انتهایی صفر است.')

        def li(txt):
            # RLM before the bullet keeps the paragraph right-to-left even when
            # the item starts with a latin word (otherwise Qt flips it to LTR)
            return ('<p dir="rtl" align="right" style="margin:1px 18px 1px 0">'
                    '\u200f•&nbsp; %s</p>' % txt)

        html = """
        <style>
          body { font-family: 'Segoe UI'; }
          code { font-family: Consolas, monospace; color: #7dd3fc; }
          h3 { margin: 2px 0 6px 0; }
          h4 { margin: 14px 0 4px 0; }
          p { margin: 3px 0; }
        </style>
        <div style="direction:rtl; font-family:'Segoe UI'; font-size:12px; color:#a9b6cc; line-height:1.85">
        <h3 style="color:#e7eefb">روش محاسبه</h3>
        <p>برنامه از طریق COM به اتوکدِ در حال اجرا وصل می‌شود و موجودیت‌های نقشه باز را
        می‌خواند؛ هیچ فایل DXF یا جدول لیست‌فرمی لازم نیست.</p>
        <p>با دکمه <b>«خواندن از نقشه»</b> هر نقشه‌ای که در اتوکد باز است قابل انتخاب است —
        لازم نیست همان نقشه فعال باشد. همان‌جا می‌توانید کل نقشه یا فقط محدوده
        انتخاب‌شده را بخوانید.</p>

        <h4 style="color:#e7eefb">۱) تعداد شاخه</h4>
        %s
        %s
        %s

        <h4 style="color:#e7eefb">۲) سر رزوه — از هندسه</h4>
        %s
        %s
        %s

        <h4 style="color:#e7eefb">۳) قاعده شکل</h4>
        <p>حداکثر تعداد سر ساده از کد شکل: <code>%s</code> %s. سر بدون شاهد، رزوه‌شده فرض نمی‌شود.</p>

        <h4 style="color:#e7eefb">۴) کوپلر</h4>
        <p><b style="color:#e7eefb">روش پیشنهادی (پیش‌فرض):</b> هر نماد کوپلر یک کوپلر است،
        به‌اندازه‌ی تعداد میلگردِ مارکی که کوپلر به آن تعمیم داده شده
        (<code>N × TN</code>). یعنی اگر روی یک میلگردِ نماینده ۲ کوپلر باشد و مارکش
        <code>N=12</code> باشد، ۲۴ کوپلر حساب می‌شود. صاحب نماد اول از روی میله‌ای که
        نماد روی سرش نشسته پیدا می‌شود و اگر نماد به میله‌ای نچسبد، از نزدیک‌ترین مارک
        همان محدوده.</p>
        <p>دو روش شمارش کوپلر در دسترس است: روش نمادها و روش قدیمی بر پایه سر رزوه.
        اما <b>فونداسیون تقویتی همیشه</b> با روش نمادها و قاعدهٔ «کمترِ دو طرف» حساب
        می‌شود و انتخاب روش روی آن اثری ندارد.</p>
        <p><b style="color:#e7eefb">انتهایی / میانی:</b> %s عضو فعال: <b>%s</b></p>
        <p><b style="color:#e7eefb">کوپلر تک‌طرف:</b> کوپلری که فقط یک میلگرد رویش نشسته اتصال
        کامل نیست؛ پیش‌فرض نادیده گرفته می‌شود و در ستون «طرف» با عدد <code>1</code> نشان داده می‌شود.</p>

        <h4 style="color:#e7eefb">۵) نوع عضو</h4>
        <p>در بالای پنل نتایج، چهار دکمه عضو کنار هم هستند. هر دکمه را بزنید پررنگ
        می‌ماند و گزینه‌های همان بخش در ردیف زیرین ظاهر می‌شوند (برای دیوار برشی سه ردیف):</p>
        <p>فونداسیون ← میلگرد اصلی / تقویتی &nbsp;·&nbsp; ستون ← میلگرد اصلی / میلگرد ریشه
        &nbsp;·&nbsp; دیوار برشی ← کمرکش و میلگرد اصلی ← (میلگرد اصلی / میلگرد ریشه)
        &nbsp;·&nbsp; تیر ← میلگرد اصلی</p>
        <p><b style="color:#e7eefb">کوپلر انتهایی</b> فقط جایی معنی دارد که میلگرد عمودی با خم
        شروع نشود: میلگرد ریشه ستون و دیوار برشی، میلگرد اصلی ستون/دیوار و کمرکش.
        فونداسیون و تیر کوپلر انتهایی ندارند و همه کوپلرهایشان میانی است.</p>
        <p><b style="color:#e7eefb">فونداسیون تقویتی:</b> چون ممکن است اتریبیوت‌ها اصلاح نشده
        باشند، شمارش با وزن ۷۸٪ هندسه و ۲۲٪ اتریبیوت انجام می‌شود؛ مارک‌هایی که این دو با هم
        اختلاف دارند در ستون «منبع» با <span style="color:#fbbf24">⚠</span> علامت می‌خورند.</p>

        <h4 style="color:#e7eefb">۶) معرفی شکل کوپلر</h4>
        <p>در تنظیمات ← «معرفی شکل کوپلر»، شکل کوپلر انتهایی و میانی را یک بار معرفی کنید.
        دو راه دارد: انتخاب شکل در اتوکد، یا انتخاب یکی از بلاک‌های همان نقشه.</p>
        <p>دکمه <b>«فراخوانی از اتوکد»</b> خودش به اتوکد وصل می‌شود؛ یک پیام می‌آید و با
        تأیید آن، پنجره اتوکد فعال می‌شود و شما بلاک را انتخاب می‌کنید (Esc = انصراف).
        هیچ لیسپی لازم نیست.</p>
        <p>اگر شکل خودکار واضح نشد، با <code>Start + Shift + S</code> یک اسکرین‌شات ناحیه‌ای
        از بلاک بگیرید و از دکمه «تصویر» ← «از کلیپ‌بورد» استفاده کنید؛ همان تصویر ذخیره و
        در همه‌جا نشان داده می‌شود.</p>
        <p>شکل معرفی‌شده در برگ «هندسه کوپلرها» کنار هر کوپلر و در دو کارت بالای جدول دیده می‌شود.</p>

        <h4 style="color:#e7eefb">۷) این نقشه</h4>
        %s
        %s
        %s
        %s
        %s
        %s
        %s

        <h4 style="color:#e7eefb">۸) خروجی</h4>
        <p>دکمه «خروجی اکسل» یک فایل <code>.xlsx</code> با چهار برگ می‌سازد: خلاصه،
        ریز مارک‌ها، کوپلرها و راهنما. خروجی CSV هم کنارش در دسترس است.</p>
        </div>
        """ % (
            li('<code>N</code> تعداد در بازه · <code>TN</code> ضریب تکرار (خالی = ۱)'),
            li('تعداد شاخه = <code>N × TN</code>'),
            li('<code>PO</code> مارک · <code>Des1</code> سایز · <code>Des2</code> طول (cm) · '
               '<code>Des3</code> کد شکل'),
            li('سر لیدر → نزدیک‌ترین میلگرد (لایه میلگرد خودکار تشخیص داده می‌شود)'),
            li('دو انتهای آن میلگرد: آیا بلوک کوپلر (<code>%s</code>) روی سرش نشسته؟'
               % ' · '.join([b for b in (self.cfg.get('coupler_block'),
                                          self.cfg.get('coupler_block_end'),
                                          self.cfg.get('coupler_block_mid')) if b])),
            li('اتصال دوطرفه شاهد رزوه است؛ نبود شاهد و نماد تک‌طرف برای بررسی جدا می‌شوند.'),
            self.cfg['shape_map'],
            '(فعال برای تعداد سرهای ساده احتمالی)' if self.cfg['use_shape'] else '(خاموش — سرهای بدون شاهد نامشخص‌اند)',
            end_note, element,
            li('حباب خوانده‌شده: %s' % '{:,}'.format(c['bubbles'])),
            li('نماد کوپلر: %s' % '{:,}'.format(c['couplers'])),
            li('میلگرد: %s' % '{:,}'.format(c['bars'])),
            li('لیدر: %s' % '{:,}'.format(c['leaders'])),
            li('ضریب شبکه: %s' % mesh),
            li('کنترل شاخه: %s + %s + %s + %s نامشخص = %s' % ('{:,}'.format(t['e0']), '{:,}'.format(t['e1']),
                '{:,}'.format(t['e2']), '{:,}'.format(t['uncertain_pieces']), '{:,}'.format(t['pieces']))),
            li('سر رزوه: %s دارای شاهد و %s نامشخص؛ کوپلر با روش مستقل حساب می‌شود.' % (
                '{:,}'.format(t['ends']), '{:,}'.format(t['thread_unknown']))),
        )
        if self.office_theme:
            html = html.replace('Segoe UI', 'Vazirmatn')
        self.help.setHtml(office_recolor(html, self.office_theme))

    # ---------------- export ----------------
    def _scope_label(self):
        if self.scope == 'pick':
            return 'محدوده انتخابی (%s موجودیت)' % '{:,}'.format(self.selected)
        return 'کل نقشه'

    def export_xlsx(self):
        if not self.res:
            return
        base = os.path.splitext(self.drawing or 'takeoff')[0]
        path, _ = QFileDialog.getSaveFileName(
            self, 'ذخیره خروجی اکسل', base + '_FUD-CuplerThread.xlsx', 'Excel (*.xlsx)')
        if not path:
            return
        try:
            import exporter
            exporter.export_xlsx(path, self.res, self.cfg, self.drawing, self._scope_label())
            self.status('اکسل ذخیره شد: ' + path)
        except Exception as exc:                       # noqa: BLE001
            QMessageBox.warning(self, 'خطا در ذخیره', str(exc))

    def export_acad_table(self):
        if not self.res:
            return
        try:
            pythoncom.CoInitialize()
            app = acad.get_app(launch=False)
        except Exception:                              # noqa: BLE001
            QMessageBox.warning(self, 'اتصال به اتوکد',
                                'اتوکد باز نیست یا دسترسی به آن ممکن نشد.\n'
                                'اول اتوکد را باز کنید و نقشه را لود کنید.')
            return

        t = self.res['totals']
        headers = ['SIZE', 'MARKS', 'BARS', '0-THR', '1-THR', '2-THR',
                   'THREADS', 'COUPLERS', 'END', 'MID', 'LENGTH', 'UNCERTAIN']
        rows = []
        for s in self.res['sizes']:
            rows.append(['Ø%d' % s['size'] if s['size'] else '-', s['marks'], s['pieces'],
                         s['e0'], s['e1'], s['e2'], s['ends'], s['couplers'],
                         s.get('cpl_end', 0), s.get('cpl_mid', 0), s['length'], s['uncertain_pieces']])
        rows.append(['TOTAL', t['marks'], t['pieces'], t['e0'], t['e1'], t['e2'],
                     t['ends'], t['couplers'], t.get('cpl_end', 0),
                     t.get('cpl_mid', 0), t['length'], t['uncertain_pieces']])

        # text height follows the drawing scale (bubble radius)
        radii = sorted(float(b.get('r') or 0) for b in (self.model or {}).get('bubbles', []))
        med = radii[len(radii) // 2] if radii else 0.0
        h = max(0.1, med * 1.6) if med else 2.5

        self.status('در اتوکد نقطه درج جدول را انتخاب کنید…')
        QApplication.processEvents()
        try:
            info = acad.draw_table(app, headers, rows, text_h=h,
                                   title='FUD COUPLER TAKE-OFF')
        except Exception as exc:                       # noqa: BLE001
            QMessageBox.warning(self, 'ترسیم جدول', str(exc) or 'ترسیم انجام نشد.')
            self.status('ترسیم جدول انجام نشد')
            return
        self.status('جدول در اتوکد رسم شد — %d سطر (لایه FUD-TABLE)' % info['rows'])

    def export_csv(self):
        if not self.res:
            return
        base = os.path.splitext(self.drawing or 'takeoff')[0]
        path, _ = QFileDialog.getSaveFileName(
            self, 'ذخیره CSV', base + '_FUD-CuplerThread.csv', 'CSV (*.csv)')
        if not path:
            return
        try:
            import exporter
            exporter.export_csv(path, self.res, self.cfg)
            self.status('CSV ذخیره شد: ' + path)
        except Exception as exc:                       # noqa: BLE001
            QMessageBox.warning(self, 'خطا در ذخیره', str(exc))

    def closeEvent(self, event):
        if self.busy:
            event.ignore()
            return
        super().closeEvent(event)
