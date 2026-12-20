#!/usr/bin/env python3
"""Pack sprite images into an atlas for 2026-12-16-aquarium.frag.

Each input becomes one cell, filled row by row from the top left. Append
flags after a colon, comma separated:
    left   mirror horizontally (fish must end up facing RIGHT)
    flipv  flip vertically
    nowhite  clear paper-white pixels left between leaves (herbarium shots)
Fish atlases centre each sprite (--anchor center, 512x256 cells). Plant
atlases sit each sprite on the cell's bottom edge (--anchor bottom,
512x512 cells) so the shader can root it on the ground.

Inputs work best as PNG cutouts with a transparent background. Images with
no alpha (a fish shot on a plain white or black backdrop) can be keyed with
--key, which removes pixels close to the colour found in the image corners.

    python3 script/pack-atlas.py -o assets/fish-atlas.png \\
        tang.png clown.png:left angel.jpg --key 40
    python3 script/pack-atlas.py -o assets/plant-atlas.png \\
        --cell 512x512 --anchor bottom grass.png fan.png anemone.png:flipv

Then copy the printed grid size into the shader's #defines.
"""

import argparse
import math
import sys

from PIL import Image, ImageChops, ImageFilter, ImageMath


def key_background(img, tolerance, feather):
    """Make pixels near the average corner colour transparent."""
    rgb = img.convert("RGB")
    w, h = rgb.size
    corners = [rgb.getpixel(p) for p in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1))]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))

    diff = ImageChops.difference(rgb, Image.new("RGB", rgb.size, bg)).convert("L")
    # distance below tolerance -> transparent, ramp over `feather` levels
    lut = [0 if v <= tolerance else min(255, int((v - tolerance) * 255 / max(feather, 1))) for v in range(256)]
    alpha = diff.point(lut).filter(ImageFilter.MedianFilter(3))
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


def clear_white(img, lo=170, sat=40):
    """Make bright, unsaturated (paper) pixels transparent, with a soft ramp."""
    r, g, b, a = img.split()
    mn = ImageChops.darker(ImageChops.darker(r, g), b)
    mx = ImageChops.lighter(ImageChops.lighter(r, g), b)
    chroma = ImageChops.subtract(mx, mn)
    bright = mn.point(lambda v: 255 if v >= lo + 30 else max(0, (v - lo) * 255 // 30))
    grey = chroma.point(lambda v: 255 if v <= sat else max(0, 255 - (v - sat) * 255 // 20))
    paper = ImageChops.multiply(bright, grey)
    a = ImageChops.multiply(a, ImageChops.invert(paper))
    return Image.merge("RGBA", (r, g, b, a))


def bleed(img, passes=6):
    """Spread edge colours into transparent pixels so texture filtering
    doesn't drag a dark or white fringe around each fish."""
    alpha = img.getchannel("A")
    known = alpha.point(lambda a: 255 if a > 8 else 0)
    bands = list(img.convert("RGB").split())
    for i in range(passes):
        r = 2 ** i
        weight = known.filter(ImageFilter.GaussianBlur(r))
        grown = []
        for band in bands:
            spread = ImageChops.multiply(band, known).filter(ImageFilter.GaussianBlur(r))
            # normalised blur: average of the known neighbours only
            est = ImageMath.lambda_eval(
                lambda a: a["p"] * 255.0 / (a["w"] + 0.5), p=spread.convert("F"), w=weight.convert("F")
            ).convert("L")
            grown.append(Image.composite(band, est, known))
        bands = grown
        known = ImageChops.lighter(known, weight.point(lambda v: 255 if v > 4 else 0))
    out = Image.merge("RGB", bands).convert("RGBA")
    out.putalpha(alpha)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("inputs", nargs="+", help="image paths; append :left / :flipv / :left,flipv")
    ap.add_argument("-o", "--output", required=True)
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--rows", type=int, default=0, help="pad the grid to this many rows (keep atlases power-of-two)")
    ap.add_argument("--cell", default="512x256", help="cell size WxH (default 512x256)")
    ap.add_argument("--pad", type=float, default=0.04, help="padding per side, fraction of cell")
    ap.add_argument("--key", type=int, default=None, metavar="TOL",
                    help="key out the corner colour on images without alpha (try 30-60)")
    ap.add_argument("--feather", type=int, default=24)
    ap.add_argument("--anchor", choices=("center", "bottom"), default="center")
    args = ap.parse_args()

    cw, ch = (int(v) for v in args.cell.lower().split("x"))
    n = len(args.inputs)
    cols = min(args.cols, n)
    rows = max(math.ceil(n / cols), args.rows)
    atlas = Image.new("RGBA", (cw * cols, ch * rows), (0, 0, 0, 0))

    for i, spec in enumerate(args.inputs):
        path, _, flagstr = spec.partition(":")
        flags = set(f for f in flagstr.split(",") if f)
        img = Image.open(path)
        has_alpha = img.mode in ("RGBA", "LA") or "transparency" in img.info
        img = img.convert("RGBA")
        if not has_alpha:
            if args.key is None:
                print(f"warning: {path} has no alpha; pass --key to remove its background", file=sys.stderr)
            else:
                img = key_background(img, args.key, args.feather)
        if "left" in flags:
            img = img.transpose(Image.FLIP_LEFT_RIGHT)
        if "nowhite" in flags:
            img = clear_white(img)
        if "flipv" in flags:
            img = img.transpose(Image.FLIP_TOP_BOTTOM)

        bbox = img.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox()
        if bbox:
            img = img.crop(bbox)

        bottom = args.anchor == "bottom"
        bw, bh = cw * (1 - 2 * args.pad), ch * (1 - (1 if bottom else 2) * args.pad)
        s = min(bw / img.width, bh / img.height)
        img = img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)
        img = bleed(img)

        cell = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        y = ch - img.height if bottom else (ch - img.height) // 2
        cell.paste(img, ((cw - img.width) // 2, y))
        cell = bleed(cell, passes=4)
        atlas.paste(cell, ((i % cols) * cw, (i // cols) * ch))
        print(f"cell {i}: {path} {sorted(flags) or ''}", file=sys.stderr)

    atlas.save(args.output)
    print(f"wrote {args.output} ({atlas.width}x{atlas.height})", file=sys.stderr)
    print(f"cols {cols:.1f}  rows {rows:.1f}  count {n:.1f}  cell aspect {cw / ch:.1f}")


if __name__ == "__main__":
    main()
