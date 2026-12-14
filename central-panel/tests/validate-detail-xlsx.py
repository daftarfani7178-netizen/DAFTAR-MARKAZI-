# Verify actual ZIP CRC and every physical worksheet row without loading XML into RAM.
import sys, zipfile, xml.etree.ElementTree as ET, os
from pathlib import Path
p = Path(sys.argv[1])
ns = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
counts = {'اندازه':0,'کسری':0,'جمع':0}
net = 0
with zipfile.ZipFile(p) as z:
    assert z.testzip() is None
    for name in z.namelist():
        if name.endswith('.xml') and not name.startswith('xl/worksheets/'):
            ET.fromstring(z.read(name))
    styles = ET.fromstring(z.read('xl/styles.xml')).find(ns+'cellXfs')
    centered = {str(i) for i, xf in enumerate(styles) if (a:=xf.find(ns+'alignment')) is not None and a.get('horizontal')=='center' and a.get('vertical')=='center'}
    with z.open('xl/worksheets/sheet1.xml') as f:
        current = 0
        for event, obj in ET.iterparse(f, events=('end',)):
            if obj.tag == ns+'dimension':
                assert obj.attrib['ref']=='A1:AG150002'
            elif obj.tag == ns+'sheetView':
                assert obj.attrib['rightToLeft']=='1'
            elif obj.tag == ns+'row':
                current += 1
                assert obj.attrib['r']==str(current)
                cells = list(obj)
                assert len(cells)==33, (current,len(cells))
                assert all(c.get('s') in centered for c in cells), current
                def val(col):
                    cell = cells[col]
                    return ''.join(cell.itertext())
                if current>1:
                    kind=val(14)
                    counts[kind]+=1
                    if kind=='اندازه':
                        assert cells[29].attrib.get('t','n')=='n'
                        assert float(val(29))==14
                        net+=float(val(29))
                    elif kind=='کسری':
                        assert float(val(28))==2
                        assert val(12)==f'parent-{(current-2)//3}'
                    else:
                        assert current==150002 and float(val(29))==700000
                obj.clear()
        assert current==150002
assert counts=={'اندازه':50000,'کسری':100000,'جمع':1},counts
assert net==700000
print('XLSX_STRESS_VALIDATED',counts,net,p.stat().st_size)
# Validation is read-only; retain the workbook for actual Excel acceptance.
