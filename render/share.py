# תמונות לתצוגה מקדימה של קישורים, 1200x630. הרצה: python render/share.py media
import json, os, sys; from PIL import Image
media = sys.argv[1]; W, H = 1200, 630
for p in json.load(open('data/catalog.json', encoding='utf8'))['products']:
    out = os.path.join(media, f"share-{p['id']}.jpg")
    if p.get('hidden') or not p['images']:
        if os.path.exists(out): os.remove(out)
        continue
    bg = Image.new('RGB', (W, H), '#EDEFF2')
    if p['id'] == 'max':  # המוצר המוביל, וגם דף הבית: התמונה ברכב
        im = Image.open(os.path.join(media, 'car-day.webp')).convert('RGB'); h = round(im.width * H / W); y = (im.height - h) // 2
        bg = im.crop((0, y, im.width, y + h)).resize((W, H), Image.LANCZOS)
    else:
        im = Image.open(os.path.join(media, p['images'][0] + '.webp')).convert('RGBA'); s = 700; im = im.resize((s, s), Image.LANCZOS); bg.paste(im, ((W - s) // 2, (H - s) // 2), im)
    bg.save(out, quality=84, optimize=True)
