"""Optional binary audit: requires fonttools and brotli; no network requests."""
from pathlib import Path
from fontTools.ttLib import TTFont
import re
root = Path(__file__).resolve().parents[1] / 'artifacts/adlens'
css = (root / 'src/fonts.css').read_text(encoding='utf-8')
coverage = set()
files = set()
for block in re.findall(r'@font-face\s*\{[^}]+\}', css):
    name = re.search(r'url\(/fonts/([^)]+)\)', block)[1]
    if name in files:
        continue
    files.add(name)
    font = TTFont(root / 'public/fonts' / name)
    axis = next(a for a in font['fvar'].axes if a.axisTag == 'wght')
    assert axis.minValue <= 400 and axis.maxValue >= (800 if "'Noto Sans KR'" in block else 700)
    if "'Noto Sans KR'" in block:
        coverage.update(font.getBestCmap())
    font.close()
missing = set(range(0xac00, 0xd7a4)) - coverage
assert not missing, f'Missing Korean syllables: {sorted(missing)}'
assert set(map(ord, '한글광고성과분석캠페인힣ABCxyz0123456789')) <= coverage
print(f'PASS binary cmap: all 11,172 Hangul syllables and Korean/Latin sample; variable axes in all {len(files)} files')
