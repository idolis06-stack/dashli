# דועך את הצל לפני קצה התמונה ושומר webp. python render/post.py <מקור> <יעד> <גודל>
import sys, glob, os; from PIL import Image; import numpy as np
src, dst, size = sys.argv[1], sys.argv[2], int(sys.argv[3]); os.makedirs(dst, exist_ok=True)
for f in sorted(glob.glob(src + '/*.png')):
    im = Image.open(f).resize((size, size), Image.LANCZOS); a = np.asarray(im).copy(); t = np.linspace(0, 1, size)
    e = np.clip(np.minimum(t, 1-t) / .07, 0, 1); e = e*e*(3-2*e); al = a[..., 3].astype('float32') * np.minimum.outer(e, e)
    if os.path.basename(f)[:-4] not in ('moto-5', 'moto-7', 'headrest-1'): a[..., 3] = al.astype('uint8')  # הכידון והמושב ממשיכים עד קצה התמונה
    Image.fromarray(a).save(os.path.join(dst, os.path.basename(f)[:-3] + 'webp'), quality=86, method=5)
