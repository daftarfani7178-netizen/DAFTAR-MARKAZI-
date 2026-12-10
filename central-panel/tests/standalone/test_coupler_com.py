# Fake COM tests, no installed AutoCAD.
import importlib.util
import pathlib
import sys
import types
import unittest
from unittest.mock import patch

class ComError(Exception):
    def __init__(self, hr):
        self.hresult = hr
        super().__init__(hr)
pythoncom = types.ModuleType("pythoncom")
pythoncom.com_error = ComError
pythoncom.CLSIDFromProgID = lambda x: x
pythoncom.CLSCTX_LOCAL_SERVER = 4
pythoncom.IID_IDispatch = object()
pythoncom.GetActiveObject = lambda _: None
pythoncom.CoCreateInstance = lambda *args: None
client = types.ModuleType("win32com.client")
client.VARIANT = lambda *args: args
client.dynamic = types.SimpleNamespace(CDispatch=object, Dispatch=lambda x:x)
win32 = types.ModuleType("win32com")
win32.client = client
sys.modules.update({"pythoncom":pythoncom,"win32com":win32,"win32com.client":client,"engine":types.ModuleType("engine")})
root=pathlib.Path(__file__).resolve().parents[3]
source=next(root.glob("6-*/FUD-CuplerThread-src/acad.py"))
spec=importlib.util.spec_from_file_location("coupler_acad", source)
acad=importlib.util.module_from_spec(spec)
spec.loader.exec_module(acad)
class TestCoupler(unittest.TestCase):
    def test_retries_both_busy_hresult_values(self):
        for code in (acad.RPC_E_CALL_REJECTED,acad.RPC_E_SERVERCALL_RETRYLATER):
            with patch.object(acad.time,"sleep"), patch.object(pythoncom,"GetActiveObject",side_effect=[ComError(code),"ok"]):
                self.assertEqual(acad.get_app(),"ok")
    def test_busy_does_not_launch_another_instance(self):
        with patch.object(acad.time,"sleep"), patch.object(pythoncom,"GetActiveObject",side_effect=ComError(acad.RPC_E_CALL_REJECTED)), patch.object(pythoncom,"CoCreateInstance") as launch:
            with self.assertRaises(acad.AcadError): acad.get_app(launch=True)
            launch.assert_not_called()
    def test_only_unavailable_can_launch(self):
        with patch.object(pythoncom,"GetActiveObject",side_effect=ComError(acad.MK_E_UNAVAILABLE)),patch.object(pythoncom,"CoCreateInstance",return_value="new") as launch:
            self.assertEqual(acad.get_app(launch=True),"new")
            launch.assert_called_once()
        with patch.object(pythoncom,"GetActiveObject",side_effect=ComError(-2147024891)),patch.object(pythoncom,"CoCreateInstance") as launch:
            with self.assertRaises(ComError):acad.get_app(launch=True)
            launch.assert_not_called()
if __name__=="__main__":unittest.main()
