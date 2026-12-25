"""Rebuilds the rounded icons from the full-bleed one (needs Pillow): python scripts/make_icons.py
icon-512.png for the website, icon.ico for Windows. Corners are transparent, so no outline shows on dark taskbars."""
from pathlib import Path
from PIL import Image, ImageDraw

IMG = Path(__file__).resolve().parent.parent / 'assets' / 'img'
ORANGE = (232, 96, 24)

def glyph():
    """How white each pixel of the maskable icon is: the symbol alone, without its background."""
    src = Image.open(IMG / 'icon-maskable-512.png').convert('RGB')
    alpha = src.getchannel('B').point(lambda b: max(0, min(255, round((b - ORANGE[2]) * 255 / (255 - ORANGE[2])))))
    return alpha.crop(alpha.getbbox())

def icon(size, fill):
    """fill: how much of the icon's width the symbol takes up."""
    big = size * 8 if size < 256 else size * 2
    mask = Image.new('L', (big, big), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius=big * 0.19, fill=255)
    g = glyph()
    w = round(big * fill); h = round(w * g.height / g.width)
    face = Image.new('RGB', (big, big), ORANGE)
    face.paste((255, 255, 255), ((big - w) // 2, (big - h) // 2), g.resize((w, h), Image.LANCZOS))
    # Shrink colour and shape separately, so edge pixels stay pure orange instead of picking up a fringe.
    out = face.resize((size, size), Image.LANCZOS)
    out.putalpha(mask.resize((size, size), Image.LANCZOS))
    return out

icon(512, 0.56).save(IMG / 'icon-512.png', optimize=True)
sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]
frames = [icon(s, 0.78 if s <= 48 else 0.66) for s in sizes]
frames[-1].save(IMG / 'icon.ico', sizes=[(s, s) for s in sizes], append_images=frames[:-1])
