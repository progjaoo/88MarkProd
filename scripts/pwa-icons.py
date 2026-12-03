# Gera os ícones do app instalado: as barras do símbolo do 88MarkPro (AudioLines, grade 24).
# Uso: python scripts/pwa-icons.py   (requer Pillow)
from pathlib import Path
from PIL import Image, ImageDraw

BACKGROUND, SYMBOL = '#111113', '#faa422'
BARS = [(2, 10, 13), (6, 6, 17), (10, 3, 21), (14, 8, 15), (18, 5, 18), (22, 10, 13)]  # x, y inicial, y final
STROKE, SCALE = 2, 4
OUT = Path(__file__).resolve().parent.parent / 'app' / 'public' / 'icons'


def icon(size, share):
    canvas = size * SCALE
    image = Image.new('RGB', (canvas, canvas), BACKGROUND)
    draw = ImageDraw.Draw(image)
    unit = canvas * share / (BARS[-1][0] - BARS[0][0] + STROKE)  # o símbolo ocupa `share` da largura
    half = STROKE * unit / 2
    for x, top, bottom in BARS:
        cx = canvas / 2 + (x - 12) * unit
        draw.rounded_rectangle(
            [cx - half, canvas / 2 + (top - 12) * unit - half, cx + half, canvas / 2 + (bottom - 12) * unit + half],
            radius=half, fill=SYMBOL)
    return image.resize((size, size), Image.LANCZOS)


OUT.mkdir(parents=True, exist_ok=True)
for name, size, share in [('icon-192', 192, .62), ('icon-512', 512, .62),
                          ('icon-maskable-512', 512, .52), ('apple-touch-icon', 180, .62)]:
    icon(size, share).save(OUT / f'{name}.png', optimize=True)
    print(name, size)
