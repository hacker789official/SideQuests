"""Rebuild every Nightfall icon. Run from the project root (needs Pillow)."""
import glob, json, os
from PIL import Image, ImageChops
src = Image.open("assets/nightfall-emblem.png").convert("RGB").crop((45, 45, 1209, 1209))
def icon(s): return src.resize((s, s), Image.LANCZOS)
def on(w, h, frac, bg=(9, 9, 11)):
    c = Image.new("RGB", (w, h), bg); s = int(min(w, h) * frac)
    layer = Image.new("RGB", (w, h)); layer.paste(icon(s), ((w - s) // 2, (h - s) // 2))
    return ImageChops.lighter(c, layer)
def save(im, p): os.makedirs(os.path.dirname(p), exist_ok=True); im.save(p)
for s, p in [(192, "public/icons/icon-192.png"), (512, "public/icons/icon-512.png"), (96, "public/icons/mark.png"), (180, "public/apple-touch-icon.png")]:
    save(icon(s), p)
icon(256).save("public/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
save(on(1600, 1600, .5), "public/nightfall-splash.png")
res = "android/app/src/main/res"
for f in glob.glob(res + "/mipmap-*/*.png"):
    w = Image.open(f).width
    save(on(w, w, .7, (0, 0, 0)) if "foreground" in f else icon(w), f)
for f in glob.glob(res + "/drawable*/splash.png"):
    w, h = Image.open(f).size; save(on(w, h, .55), f)
t = "desktop/src-tauri/icons/"
for n, s in [("32x32", 32), ("128x128", 128), ("icon", 512), ("tray", 64)]:
    save(icon(s).convert("RGBA"), t + n + ".png")
icon(1024).convert("RGBA").save(t + "icon.icns")
icon(256).convert("RGBA").save(t + "icon.ico", sizes=[(s, s) for s in (16, 32, 48, 64, 128, 256)])
ios = "resources/ios/Assets.xcassets/"
def js(p, images): json.dump({"images": images, "info": {"author": "xcode", "version": 1}}, open(p, "w"), indent=2)
save(icon(1024), ios + "AppIcon.appiconset/icon-1024.png")
js(ios + "AppIcon.appiconset/Contents.json", [{"filename": "icon-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}])
save(on(2732, 2732, .35), ios + "Splash.imageset/splash.png")
js(ios + "Splash.imageset/Contents.json", [{"filename": "splash.png", "idiom": "universal"}])
