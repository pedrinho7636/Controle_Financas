"""Gera os ícones do app em public/icons (precisa de Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

pasta = Path(__file__).resolve().parent.parent / "public" / "icons"
pasta.mkdir(parents=True, exist_ok=True)

def icone(tam):
    img = Image.new("RGB", (tam, tam), (47, 111, 222))
    d = ImageDraw.Draw(img)
    s = tam / 180
    # três barras de gráfico subindo
    for i, h in enumerate([50, 80, 110]):
        x = (42 + i * 36) * s
        d.rounded_rectangle([x, (140 - h) * s, x + 24 * s, 140 * s], radius=6 * s, fill=(255, 255, 255))
    d.rounded_rectangle([34 * s, 146 * s, 146 * s, 152 * s], radius=3 * s, fill=(200, 220, 255))
    return img

icone(180).save(pasta / "apple-touch-icon.png")
icone(192).save(pasta / "icon-192.png")
icone(512).save(pasta / "icon-512.png")
print("Ícones gerados em", pasta)
