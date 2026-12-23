import sys
from PIL import Image
out, cols, s = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
ims = [Image.open(f'shots/{n}.png').convert('RGB') for n in sys.argv[4:]]
w, h = ims[0].size; W, H = int(w * s), int(h * s); rows = -(-len(ims) // cols)
o = Image.new('RGB', (W * cols, H * rows))
for i, im in enumerate(ims): o.paste(im.resize((W, H), Image.LANCZOS), ((i % cols) * W, (i // cols) * H))
o.save(f'shots/{out}.png'); print(o.size)
