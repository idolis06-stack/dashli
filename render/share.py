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
        im = Image.open(os.path.join(media, 'max-road.webp')).convert('RGB'); h = round(im.width * H / W); y = (im.height - h) // 2
        bg = im.crop((0, y, im.width, y + h)).resize((W, H), Image.LANCZOS)
    else:
        # התמונה המרובעת במרכז, והקיר והשולחן נמתחים לצדדים
        im = Image.open(os.path.join(media, p['images'][0] + '.webp')).convert('RGB'); s = 760; im = im.resize((s, s), Image.LANCZOS).crop((0, (s - H) // 2, s, (s - H) // 2 + H)); x = (W - s) // 2
        bg.paste(im.crop((0, 0, 1, H)).resize((x, H)), (0, 0)); bg.paste(im.crop((s - 1, 0, s, H)).resize((W - x - s, H)), (x + s, 0)); bg.paste(im, (x, 0))
    bg.save(out, quality=84, optimize=True)
