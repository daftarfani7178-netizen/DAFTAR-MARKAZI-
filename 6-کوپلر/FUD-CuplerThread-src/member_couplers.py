"""Explicit two-member matching; does not alter drawing-based takeoff."""
import re

_DIGITS = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789')
_BAR = re.compile(r'(?<![\w.])(\d+)\s*[ØøΦφФф⌀TtFfDd#ت]\s*(\d+)(?![\d.])')
_DIAM = re.compile(r'^\s*[ØøΦφФф⌀TtFfDd#ت]\s*(\d+)\s*$')


def parse_text(value):
    text = str(value or '').translate(_DIGITS).replace('%%c', 'Ø').replace('%%C', 'Ø')
    text = re.sub(r'\\[A-Za-z][^;\\]*;', ' ', text).replace('\\P', ' ')
    matches = list(_BAR.finditer(text))
    if len(matches) != 1 or '@' in text or re.search(r'\d\s*[xX×*]\s*\d', text):
        raise ValueError('تعداد و قطر باید به‌صورت مشخص، مانند 20Ø28، در متن باشد.')
    count, size = (int(x) for x in matches[0].groups())
    if not (0 < count <= 9999 and 0 < size <= 100):
        raise ValueError('تعداد یا قطر میلگرد معتبر نیست.')
    return count, size


def parse_attributes(attrs):
    attrs = {str(k).upper(): str(v).strip().translate(_DIGITS) for k, v in attrs.items()}
    if attrs.get('__DM_COUNT_MODE') == 'column-counts-v1':
        n1, n2 = attrs.get('N1', ''), attrs.get('N2', '')
        if not (n1.isdecimal() and n2.isdecimal() and 0 < int(n1) * int(n2) <= 9999):
            raise ValueError('تعداد عضو و میلگرد در تگ‌های N1 و N2 معتبر نیست.')
        if attrs.get('N') and attrs['N'] != n1:
            raise ValueError('تگ تعداد عضو با N1 سازگار نیست.')
        attrs['N1'] = str(int(n1) * int(n2))
        attrs.pop('N', None)
        attrs.pop('TN', None)
        attrs.pop('PN', None)
    value = attrs.get('DES1') or attrs.get('DES') or ''
    if attrs.get('N') and attrs.get('N1') and attrs['N'] != attrs['N1']:
        raise ValueError('تعدادهای N و N1 با هم سازگار نیستند.')
    try:
        parsed = parse_text(value)
    except ValueError:
        match = _DIAM.fullmatch(value)
        n = attrs.get('N') or attrs.get('N1') or ''
        tn = attrs.get('TN') or attrs.get('PN') or ''
        if not match or not n.isdigit() or (tn and not tn.isdigit()):
            raise ValueError('اتریبیوت باید قطر و تعداد صریح داشته باشد.')
        count, size = int(n) * (int(tn) if tn else 1), int(match.group(1))
        if not (0 < count <= 9999 and 0 < size <= 100):
            raise ValueError('تعداد یا قطر اتریبیوت معتبر نیست.')
        return count, size
    explicit = attrs.get('N') or attrs.get('N1')
    multiplier = attrs.get('TN') or attrs.get('PN') or '1'
    if explicit and (not explicit.isdigit() or not multiplier.isdigit() or
                     int(explicit) * int(multiplier) != parsed[0]):
        raise ValueError('تعداد نوشته‌شده و تعداد اتریبیوت با هم سازگار نیستند.')
    return parsed


def shared_representations(sources, records, confirm=None):
    """Pair a text with at most one matching block when the operator confirms."""
    from collections import defaultdict, deque

    if len(sources) != len(records):
        raise ValueError('تعداد منابع با ردیف‌های انتخاب سازگار نیست.')
    texts = defaultdict(deque)
    for index, (source, row) in enumerate(zip(sources, records)):
        if source == 'text':
            texts[row].append(index)
    filtered = []
    for index, (source, row) in enumerate(zip(sources, records)):
        if source == 'attribute' and texts[row]:
            other = texts[row].popleft()
            decision = True if confirm is None else confirm(other, index, row)
            if decision is None:
                return None
            if decision:
                continue
        filtered.append(row)
    return filtered


def combine(records):
    if not records:
        raise ValueError('هیچ داده‌ای انتخاب نشده است.')
    sizes = {size for _, size in records}
    if len(sizes) != 1:
        raise ValueError('چند قطر انتخاب شده؛ تطبیق آن‌ها را جداگانه انتخاب کنید.')
    return sum(count for count, _ in records), sizes.pop()


def match_members(first, second):
    a, da = combine(first)
    b, db = combine(second)
    return {'count': min(a, b), 'first_size': da, 'second_size': db,
            'kind': 'میانی' if da == db else 'تبدیلی',
            'first_unmatched': max(0, a-b), 'second_unmatched': max(0, b-a)}
