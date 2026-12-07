#!/usr/bin/env python3
"""Generate the favicon and the opaque Apple touch icon from the DN outline."""
from pathlib import Path

from PIL import Image, ImageDraw

SIZE = 180
BLUE = "#234bdb"
DOCS = Path(__file__).resolve().parents[1] / "docs"
outline = [(29, 51), (66, 51)]


def curve(control1, control2, end):
    start = outline[-1]
    for i in range(1, 21):
        t = i / 20
        u = 1 - t
        outline.append(tuple(
            u**3 * a + 3 * u**2 * t * b + 3 * u * t**2 * c + t**3 * d
            for a, b, c, d in zip(start, control1, control2, end)
        ))


curve((85, 51), (96, 58), (108, 72))
outline.extend([(130, 97), (130, 51), (151, 51), (151, 129), (130, 129), (91, 84)])
curve((85, 77), (77, 71), (66, 71))
outline.extend([(50, 71), (50, 109), (65, 109)])
curve((76, 109), (83, 102), (85, 90))
outline.append((101, 108))
curve((95, 121), (83, 129), (66, 129))
outline.append((29, 129))

points = " ".join(f"{x:.2f},{y:.2f}" for x, y in outline)
(DOCS / "icon.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" role="img" aria-labelledby="title">\n'
    '<title id="title">THE DAILY NOISE · DN</title>\n'
    f'<rect width="180" height="180" rx="38" fill="{BLUE}"/>\n'
    f'<polygon points="{points}" fill="#fff"/>\n'
    '</svg>\n', encoding="utf-8",
)

scale = 4
image = Image.new("RGB", (SIZE * scale, SIZE * scale), BLUE)
ImageDraw.Draw(image).polygon([(round(x * scale), round(y * scale)) for x, y in outline], fill="white")
image.resize((SIZE, SIZE), Image.Resampling.LANCZOS).save(DOCS / "apple-touch-icon.png", optimize=True)
