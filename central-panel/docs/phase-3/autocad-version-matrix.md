# Phase 3H compatibility target (not live acceptance)
Full Windows AutoCAD only. Version number is not an acceptance result. All rows below remain untested in this revision; AutoCAD 2024 has historical samples on earlier commits.
| Release | Native TABLE | Secure mode | LISP text engine | Status |
|---|---|---|---|---|
| 2000 | line/text only | legacy / capability probe | legacy MBCS | not live tested |
| 2001 | line/text only | legacy / capability probe | legacy MBCS | not live tested |
| 2002 | line/text only | legacy / capability probe | legacy MBCS | not live tested |
| 2003 | line/text only | legacy / capability probe | legacy MBCS | not live tested |
| 2004 | line/text only | legacy / capability probe | legacy MBCS | not live tested |
| 2005 | available; verify API | legacy / capability probe | legacy MBCS | not live tested |
| 2006 | available; verify API | legacy / capability probe | legacy MBCS | not live tested |
| 2007 | available; verify API | legacy / capability probe | legacy MBCS | not live tested |
| 2008 | available; verify API | legacy / capability probe | legacy MBCS | not live tested |
| 2009 | available; verify API | legacy / capability probe | legacy MBCS | not live tested |
| 2010 | available; verify API | legacy / capability probe | legacy MBCS | not live tested |
| 2011 | available; verify API | legacy / capability probe | legacy MBCS | not live tested |
| 2012 | available; verify API | legacy / capability probe | legacy MBCS | not live tested |
| 2013 | available; verify API | legacy / capability probe | legacy MBCS | not live tested |
| 2014 | available; verify API | SECURELOAD policy | legacy MBCS | not live tested |
| 2015 | available; verify API | SECURELOAD policy | legacy MBCS | not live tested |
| 2016 | available; verify API | SECURELOAD policy | legacy MBCS | not live tested |
| 2017 | available; verify API | SECURELOAD policy | legacy MBCS | not live tested |
| 2018 | available; verify API | SECURELOAD policy | legacy MBCS | not live tested |
| 2019 | available; verify API | SECURELOAD policy | legacy MBCS | not live tested |
| 2020 | available; verify API | SECURELOAD policy | legacy MBCS | not live tested |
| 2021 | available; verify API | SECURELOAD policy | LISPSYS-dependent | not live tested |
| 2022 | available; verify API | SECURELOAD policy | LISPSYS-dependent | not live tested |
| 2023 | available; verify API | SECURELOAD policy | LISPSYS-dependent | not live tested |
| 2024 | available; verify API | SECURELOAD policy | LISPSYS-dependent | not live tested |
| 2025 | available; verify API | SECURELOAD policy | LISPSYS-dependent | not live tested |
| 2026 | available; verify API | SECURELOAD policy | LISPSYS-dependent | not live tested |
| 2027 | available; verify API | SECURELOAD policy | LISPSYS-dependent | not live tested |
Compatibility depends on supported Windows, installed/registered COM, process identity, feature-specific ActiveX API and actual DWG format. Electron requires a supported modern Windows host. ATT Maker currently targets x64 .NET Framework 4.8; old 32-bit CAD is an unverified out-of-process COM scenario.
References: https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-Customization/files/GUID-927E71C2-E515-438E-9D7A-246D97BEF93F.htm ; https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Customization/files/GUID-31FD1A96-C002-434E-8684-63D50BE0CF94.htm ; https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-ActiveX/files/GUID-F3522375-9407-48B7-BE25-E24BC07C5F23.htm .
