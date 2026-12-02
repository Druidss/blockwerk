"""Compose rendered PNGs on their section background into one contact sheet for review."""
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PNG = os.path.join(HERE, "png")
LIGHT = ("wallet", "mempool")


def sheet(names, out, cols=2, cell=(900, 560)):
    rows = (len(names) + cols - 1) // cols
    sh = Image.new("RGB", (cols * cell[0], rows * cell[1]), (60, 60, 60))
    for i, n in enumerate(names):
        im = Image.open(os.path.join(PNG, n + ".png")).convert("RGBA")
        bg = (240, 237, 230) if n.startswith(LIGHT) else (11, 11, 11)
        tile = Image.new("RGBA", cell, bg + (255,))
        im.thumbnail((cell[0] - 8, cell[1] - 8))
        tile.alpha_composite(im, ((cell[0] - im.width) // 2, (cell[1] - im.height) // 2))
        sh.paste(tile.convert("RGB"), ((i % cols) * cell[0], (i // cols) * cell[1]))
    sh.save(out, quality=88)


if __name__ == "__main__":
    out = sys.argv[1]
    names = sys.argv[2:]
    sheet(names, out)
