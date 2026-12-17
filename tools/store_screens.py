"""App Store and Google Play screenshots for MK PDF (captioned, English).

Raw screens: the app's real phone and tablet screens, captured from the built app with
store/appstore/raw/shots-mobile.cjs and the sample Green-Valley-Proposal.pdf (phone 1320x2868, tablet 2064x2752).
Mac screens: store/appstore/raw/mac/*.png, captured from the native Mac App Store build.

    python3 tools/store_screens.py

Writes:
  store/appstore/screenshots/iphone/NN-*.png   1320 x 2868  (App Store 6.9" iPhone)
  store/appstore/screenshots/ipad/NN-*.png     2064 x 2752  (App Store 13" iPad, portrait)
  store/appstore/screenshots/mac/NN-*.png      2880 x 1800  (Mac App Store), when raw Mac screens exist
  store/play/screenshots/phone/NN-*.png        1290 x 2580  (Google Play phone, 2:1)
  store/play/screenshots/tablet/NN-*.png       1600 x 2560  (Google Play tablet, portrait)
  store/play/feature-graphic.png               1024 x 500
  store/play/icon-512.png                      512 x 512
"""
import glob
import os

from PIL import Image, ImageDraw, ImageFilter

import winstore_screens as ws

ROOT = ws.ROOT
RAW = os.path.join(ROOT, "store", "appstore", "raw")
AS = os.path.join(ROOT, "store", "appstore", "screenshots")
PLAY = os.path.join(ROOT, "store", "play")
ICON = os.path.join(ROOT, "cross", "public", "icon-1024.png")

PHONE = [
    ("doc", "Every PDF tool,\nin your pocket", "View, edit, sign, organize and convert, all offline"),
    ("edit", "Edit the real text,\nnot a text box", "Tap a paragraph and retype it in the document's own font"),
    ("sign", "Fill forms\nand sign anywhere", "Type into any form and add your signature, no printing"),
    ("scanocr", "Scans become\nsearchable text", "Text recognition in English and Arabic, on your device"),
    ("organize", "Organize pages\nin seconds", "Reorder, rotate, delete, split and combine files"),
    ("export", "PDF to Word,\nExcel and more", "Layout, fonts, tables and images rebuilt in the new file"),
    ("protect", "Lock it with\na password", "Choose who can open, print, copy or change your PDF"),
]
TABLET = [
    ("sign", "Every PDF tool\non your iPad", "View, edit, sign, organize and convert, all offline"),
    ("edit", "Edit the real text,\nnot a text box", "Tap a paragraph and retype it in the document's own font"),
    ("organize", "Organize pages\nin seconds", "Reorder, rotate, delete, split and combine files"),
    ("export", "PDF to Word,\nExcel and more", "Layout, fonts, tables and images rebuilt in the new file"),
    ("scanocr", "Scans become\nsearchable text", "Text recognition in English and Arabic, on your device"),
]
MAC = [
    ("doc", "Every PDF tool,\nright on your Mac", "View, edit, sign, organize and convert, all offline"),
    ("edit", "Edit the real text,\nnot a text box", "Click a paragraph and retype it in the document's own font"),
    ("sign", "Fill forms\nand sign", "Type into any form and add your signature, no printing"),
    ("organize", "Organize pages\nin seconds", "Reorder, rotate, delete, split and combine files"),
    ("export", "PDF to Word,\nExcel and more", "Layout, fonts, tables and images rebuilt in the new file"),
]


def device_frame(shot, width, corner=0.13, bezel=0.028):
    """The screen inside a slim dark device body with rounded corners and a soft shadow."""
    bez = int(width * bezel)
    inner_w = width - 2 * bez
    inner_h = int(shot.height * inner_w / shot.width)
    screen = shot.convert("RGB").resize((inner_w, inner_h), Image.LANCZOS)
    body_h = inner_h + 2 * bez
    r_out = int(width * corner)
    r_in = max(r_out - bez, 4)
    pad = int(width * 0.08)
    out = Image.new("RGBA", (width + 2 * pad, body_h + 2 * pad), (0, 0, 0, 0))
    sh = Image.new("L", (out.width // 4, out.height // 4), 0)
    ImageDraw.Draw(sh).rounded_rectangle((pad // 4, (pad + pad // 3) // 4, (pad + width) // 4, (pad + body_h) // 4), radius=r_out // 4, fill=170)
    out.paste((0, 0, 0, 255), (0, 0), sh.filter(ImageFilter.GaussianBlur(pad // 7)).resize(out.size))
    d = ImageDraw.Draw(out)
    d.rounded_rectangle((pad, pad, pad + width - 1, pad + body_h - 1), radius=r_out, fill=(18, 14, 34, 255), outline=ws.GOLD + (170,), width=4)
    mask = Image.new("L", screen.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, inner_w - 1, inner_h - 1), radius=r_in, fill=255)
    out.paste(screen, (pad + bez, pad + bez), mask)
    return out, pad


def headline(img, title, sub, top_frac=0.045, size=None):
    W, H = img.size
    d = ImageDraw.Draw(img)
    margin = int(W * 0.07)
    size_h = size or int(W * 0.088)
    fh = ws.font("en", True, size_h)
    while max(d.textlength(l, font=fh) for l in title.split("\n")) > W - 2 * margin and size_h > 30:
        size_h -= 3
        fh = ws.font("en", True, size_h)
    y = int(H * top_frac)
    for i, line in enumerate(title.split("\n")):
        lw = d.textlength(line, font=fh)
        d.text(((W - lw) / 2, y), line, font=fh, fill=ws.WHITE if i == 0 else ws.GOLD_LIGHT)
        y += int(size_h * 1.15)
    fs = ws.font("en", False, int(size_h * 0.42))
    y += int(size_h * 0.2)
    for line in ws.wrap(d, sub, fs, W - 2 * margin, {}):
        lw = d.textlength(line, font=fs)
        d.text(((W - lw) / 2, y), line, font=fs, fill=(226, 210, 228))
        y += int(size_h * 0.58)
    return y


def backdrop(W, H):
    ws.W, ws.H = W, H
    return ws.backdrop()


def portrait(W, H, outdir, slides, raw, frame_w, corner, size=None):
    os.makedirs(outdir, exist_ok=True)
    bg = backdrop(W, H)
    for n, (screen, title, sub) in enumerate(slides, 1):
        img = bg.copy()
        y = headline(img, title, sub, size=size)
        frame, pad = device_frame(Image.open(os.path.join(RAW, raw, f"{screen}.png")), int(W * frame_w), corner=corner)
        img.alpha_composite(frame, ((W - frame.width) // 2, y + int(H * 0.025) - pad))   # runs off the bottom edge
        out = os.path.join(outdir, f"{n:02d}-{screen}.png")
        img.convert("RGB").save(out)
        print(out)


def landscape(W, H, outdir, slides):
    os.makedirs(outdir, exist_ok=True)
    bg = backdrop(W, H)
    for n, (screen, title, sub) in enumerate(slides, 1):
        img = bg.copy()
        y = headline(img, title, sub, top_frac=0.04, size=int(H * 0.062))
        frame, pad = ws.window(Image.open(os.path.join(RAW, "mac", f"{screen}.png")), int(W * 0.74), radius=int(W * 0.008))
        img.alpha_composite(frame, ((W - frame.width) // 2, y + int(H * 0.02) - pad))
        out = os.path.join(outdir, f"{n:02d}-{screen}.png")
        img.convert("RGB").save(out)
        print(out)


def feature_graphic(out):
    W, H = 1024, 500
    img = backdrop(W, H)
    d = ImageDraw.Draw(img)
    icon = Image.open(ICON).convert("RGBA").resize((150, 150), Image.LANCZOS)
    m = Image.new("L", icon.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, 149, 149), radius=34, fill=255)
    icon.putalpha(Image.composite(icon.getchannel("A"), m, m))
    img.alpha_composite(icon, (70, 95))
    d.text((70, 270), "MK PDF", font=ws.font("en", True, 74), fill=ws.WHITE)
    d.text((72, 360), "Edit, sign, scan and convert", font=ws.font("en", False, 30), fill=ws.GOLD_LIGHT)
    d.text((72, 402), "PDFs. Offline and private.", font=ws.font("en", False, 30), fill=(226, 210, 228))
    frame, pad = device_frame(Image.open(os.path.join(RAW, "phone", "doc.png")), 250)
    img.alpha_composite(frame, (W - frame.width - 40, 60 - pad))
    img.convert("RGB").save(out)
    print(out)


def main():
    portrait(1320, 2868, os.path.join(AS, "iphone"), PHONE, "phone", 0.80, 0.13)
    portrait(2064, 2752, os.path.join(AS, "ipad"), TABLET, "tablet", 0.80, 0.05, size=int(2064 * 0.075))
    if glob.glob(os.path.join(RAW, "mac", "*.png")):
        landscape(2880, 1800, os.path.join(AS, "mac"), [s for s in MAC if os.path.exists(os.path.join(RAW, "mac", f"{s[0]}.png"))])
    portrait(1290, 2580, os.path.join(PLAY, "screenshots", "phone"), PHONE, "phone", 0.80, 0.13)
    portrait(1600, 2560, os.path.join(PLAY, "screenshots", "tablet"), TABLET, "tablet", 0.80, 0.05, size=int(1600 * 0.075))
    feature_graphic(os.path.join(PLAY, "feature-graphic.png"))
    Image.open(ICON).convert("RGBA").resize((512, 512), Image.LANCZOS).save(os.path.join(PLAY, "icon-512.png"))


if __name__ == "__main__":
    main()
