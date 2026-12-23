"""
Peint les décors du jeu : lit chaque carte Tiled (content/**/mapas/*.tmj) et produit deux images par carte,
  public/graficos/mapas/<carte>-suelo.png   ce qui est sous les personnages (sols, ombres, maisons, troncs)
  public/graficos/mapas/<carte>-techo.png   ce qui passe au-dessus d'eux (feuillages, haut des réverbères)
et src/world/decorados.ts (réverbères, fontaines, cheminées : ce que le jeu anime).
Tout est dessiné ici, pixel par pixel : une seule palette, une seule lumière (en haut à gauche), aucun pack.

Les cartes gardent le dernier mot : ce qui bloque, les habitants et les chemins viennent toujours du .tmj.
Après une modification dans Tiled ou avec scripts/mapas.py, relancer :  python3 scripts/pintar.py
"""
import hashlib
import json
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'graficos' / 'mapas'
T = 16

hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
rampa = lambda s: [hx(c) for c in s.split()]
TINTA = hx('2e1b3a')                                    # contour : prune très sombre, jamais noir
VERDE = rampa('1f3d3a 2c5a40 44803f 6da345 a0c552 d3e07a')      # feuillages
OLIVO = rampa('28403c 3d5c4a 5b7d55 80a066 abc284 d5e0a8')      # oliviers, arbustes gris-vert
CIPRES = rampa('1a3338 21483f 2f6145 437c49 649a4f 93b95f')     # cyprès
TEJA = rampa('5f2836 8d3b3c b95540 d97a4e efa468 fbcf92')       # tuiles
MADERA = rampa('3f2433 633a3a 8a5640 b27a4e d6a469')
PIEDRA = rampa('5d5068 857890 aea2ac d0c5c0 ece2d3 fdf6e6')
AGUA = rampa('2d6f9f 3b93b6 57b4c6 8fdad8 c9f2ea f4fffa')
HIERRO = rampa('231a35 3a3350 5a5674 8d8ba6')
AZUL, AZUL2 = hx('2f62ab'), hx('5b93d3')
ROSA = rampa('9c2560 d63f83 f576a8 ffb5cf')
BARRO = rampa('7a3b35 b05c41 d98a58 f3b983')


# ---------------------------------------------------------------- outils

def ruido(w, h, paso, seed):
    """Bruit doux (0..1) : une grille de hasard, interpolée."""
    r = np.random.default_rng(seed)
    gw, gh = int(w / paso) + 3, int(h / paso) + 3
    g = r.random((gh, gw))
    y, x = np.mgrid[0:h, 0:w] / paso
    iy, ix = y.astype(int), x.astype(int)
    fy, fx = y - iy, x - ix
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    return (g[iy, ix] * (1 - fx) + g[iy, ix + 1] * fx) * (1 - fy) + (g[iy + 1, ix] * (1 - fx) + g[iy + 1, ix + 1] * fx) * fy


def corre(m, n, eje):
    """Décale un masque de n cases ; le bord se prolonge (pas de repli d'un côté à l'autre)."""
    i = np.clip(np.arange(m.shape[eje]) - n, 0, m.shape[eje] - 1)
    return np.take(m, i, axis=eje)


def lienzo(w, h):
    return Image.new('RGBA', (w, h), (0, 0, 0, 0))


def contorno(im, color=TINTA, grosor=1):
    """Entoure la silhouette d'un trait d'un pixel (l'image doit avoir une marge)."""
    a = np.array(im)
    m = a[..., 3] > 0
    v = np.zeros_like(m)
    v[1:] |= m[:-1]; v[:-1] |= m[1:]; v[:, 1:] |= m[:, :-1]; v[:, :-1] |= m[:, 1:]
    a[v & ~m] = color + (255,)
    return Image.fromarray(a)


def dibujo(filas, cols):
    """Petit dessin en caractères : une lettre par couleur, « . » transparent."""
    im = lienzo(max(map(len, filas)), len(filas))
    for y, f in enumerate(filas):
        for x, c in enumerate(f):
            if c not in '. ':
                im.putpixel((x, y), cols[c] + (255,))
    return im


def follaje(w, h, ramp, seed, forma=None, r=(2.6, 4.2), densidad=1.0, frutos=None, flores=None):
    """Une masse de feuilles : des touffes rondes éclairées d'en haut à gauche, les plus hautes par-dessus."""
    rng = random.Random(seed)
    cx, cy = w / 2, h / 2
    dentro = forma or (lambda x, y: ((x - cx) / (cx - 2)) ** 2 + ((y - cy) / (cy - 2)) ** 2 <= 1)
    pts = []
    n = int(w * h / 9 * densidad)
    for _ in range(n * 6):
        x, y = rng.uniform(2, w - 2), rng.uniform(2, h - 2)
        if dentro(x, y):
            pts.append((x, y, rng.uniform(*r)))
        if len(pts) >= n:
            break
    pts.sort(key=lambda p: -p[1] + rng.uniform(-2, 2))
    a = np.zeros((h, w), int) - 1
    for x, y, rr in pts:
        # la lumière globale de la couronne (haut gauche clair, bas droite sombre) plus celle de la touffe
        glob = 2.6 - 1.5 * (y - cy) / cy - 0.8 * (x - cx) / cx
        for py in range(max(0, int(y - rr)), min(h, int(y + rr) + 2)):
            for px in range(max(0, int(x - rr)), min(w, int(x + rr) + 2)):
                dx, dy = (px + .5 - x) / rr, (py + .5 - y) / rr
                d = dx * dx + dy * dy
                if d > 1:
                    continue
                luz = -0.55 * dx - 0.85 * dy
                t = glob + luz * 1.15 - (0.9 if d > .72 and luz < 0 else 0)
                a[py, px] = max(0 if t < 0.6 else 1, min(len(ramp) - 1, int(round(t))))
    out = np.zeros((h, w, 4), np.uint8)
    for i, c in enumerate(ramp):
        out[a == i] = c + (255,)
    im = Image.fromarray(out)
    for cols, k in ((frutos, 0), (flores, 1)):
        if not cols:
            continue
        puestos = []
        for _ in range(400):
            x, y = rng.randrange(3, w - 4), rng.randrange(3, h - 4)
            if len(puestos) >= w * h / (38 if k else 70):
                break
            if a[y, x] < 0 or a[y + 1, x + 1] < 0 or any(abs(x - q) + abs(y - s) < 4 for q, s in puestos):
                continue
            puestos.append((x, y))
            im.putpixel((x, y), cols[2] + (255,)); im.putpixel((x + 1, y), cols[1] + (255,))
            im.putpixel((x, y + 1), cols[1] + (255,)); im.putpixel((x + 1, y + 1), cols[0] + (255,))
    return contorno(im, ramp[0] if ramp[0] != VERDE[0] else hx('1b2f3a'))


# ---------------------------------------------------------------- plantes et objets
# chaque fonction rend (image, x du pied, y du pied, hauteur qui reste sous les personnages, rayon de l'ombre)

def tronco(im, x, y0, y1, ancho=4):
    d = ImageDraw.Draw(im)
    d.rectangle([x - ancho // 2 - 1, y0, x + ancho - ancho // 2, y1], fill=TINTA)
    d.rectangle([x - ancho // 2, y0, x - ancho // 2 + ancho - 1, y1], fill=MADERA[2])
    d.line([x - ancho // 2, y0, x - ancho // 2, y1], fill=MADERA[3])
    d.line([x - ancho // 2 + ancho - 1, y0, x - ancho // 2 + ancho - 1, y1], fill=MADERA[1])
    for k in (-1, 1):     # racines
        d.point([(x + k * (ancho // 2 + 1) - (k < 0), y1)], fill=MADERA[1])


def naranjo(seed):
    im = lienzo(26, 38)
    tronco(im, 13, 22, 35, 3)
    im.alpha_composite(follaje(26, 25, VERDE, seed, frutos=(hx('b8480f'), hx('f5891f'), hx('ffc45c'))), (0, 1))
    return im, 13, 36, 11, 11


def cipres(seed):
    im = lienzo(18, 42)
    tronco(im, 9, 34, 39, 3)
    f = lambda x, y: abs(x - 9) <= 5.4 * math.sin(math.pi * min(1, (y + 1) / 40) ** 1.5) ** .7 - .5
    im.alpha_composite(follaje(18, 39, CIPRES, seed, f, r=(1.5, 2.2), densidad=2.6), (0, 0))
    return im, 9, 40, 9, 7


def grande(seed):
    im = lienzo(46, 48)
    tronco(im, 23, 30, 45, 6)
    f = lambda x, y: min((((x - a) / b) ** 2 + ((y - c) / d) ** 2) for a, b, c, d in ((23, 15, 13, 10), (13, 10, 21, 9), (33, 10, 21, 9), (23, 13, 25, 8))) <= 1
    im.alpha_composite(follaje(46, 36, VERDE, seed, f, r=(3, 5), densidad=.8), (0, 0))
    return im, 23, 46, 12, 18


def arbusto(seed, flores=None, ramp=VERDE, w=18, h=15):
    return follaje(w, h, ramp, seed, r=(2, 3.2), densidad=1.3, flores=flores), w // 2, h - 1, 99, 8


def maceta(seed):
    im = lienzo(16, 21)
    flor = random.Random(seed).choice([ROSA, rampa('9e2434 dd3f45 ff8a78 ffc2a8'), rampa('c0660c ff9f1c ffd23f fff2a8')])
    im.alpha_composite(follaje(16, 13, VERDE, seed, r=(1.8, 2.8), densidad=1.5, flores=flor), (0, 0))
    im.alpha_composite(contorno(dibujo(['..........', '.bdddddca.', '.abbbbbba.', '..bdccba..', '..bdccba..', '..bdccba..', '...bccb...', '..........'],
                                       dict(a=BARRO[0], b=BARRO[1], c=BARRO[2], d=BARRO[3]))), (3, 12))
    return im, 8, 19, 99, 6


def planta(filas, cols, borde=TINTA):
    im = lienzo(18, 20)
    p = contorno(dibujo(filas, cols), borde)
    im.alpha_composite(p, ((18 - p.width) // 2, 20 - p.height))
    return im, 9, 18, 99, 5


V = dict(v=VERDE[2], V=VERDE[3], o=VERDE[1], L=VERDE[4])


def girasol(_):
    return planta(['..............', '....yYyY......', '...YyyyyY.....', '..yymmmmyy....', '..YymMMmyY.yY.', '..yymMMmyyyyyy', '..YymmmmyYymmy', '...YyyyyY.ymmy', '....yYyY..yyyy', '.....oV....oV.', '.LVV.oV.VVLoV.', '..oVVoVVVo.oV.', '....ooVo.VVoV.', '.....oV...ooV.', '..............'],
                  dict(V, y=hx('f2a51c'), Y=hx('ffd84f'), m=hx('6b3a2a'), M=hx('945438')))


def ramo(cols):
    """Un massif de fleurs : trois têtes au-dessus d'un coussin de feuilles."""
    def f(_):
        return planta(['.............', '...bcb.......', '..bcdcb..bcb.', '..abcba.bcdcb', '...aba..abcba', '.bcboV...aba.', 'bcdcb.V..oV..', 'abcba.VV.oV..', '.abaLVoVLoVL.', '..oVVLVoVVVo.', '..ooVoVVoVoo.', '...oooooooo..', '.............'],
                      dict(V, a=cols[0], b=cols[1], c=cols[2], d=cols[3]))
    return f


def helecho(_):
    return planta(['...............', '......LL.......', '..LV..VV..VL...', '.LVVV.oV.VVVL..', '..oVVVoVVVVo...', '.L..oVVVVo..VL.', 'LVVVVoVVoVVVVVL', '.oVVVVoVVVVVVo.', '...ooVVVVVoo...', '..LVVoVVoVVVL..', '..oVo.oo..oVo..', '...............'], V, hx('2c5a40'))


def tocon(_):
    m = dict(a=MADERA[0], b=MADERA[1], c=MADERA[2], d=MADERA[3], e=MADERA[4], v=VERDE[3])
    return planta(['..............', '...eeeeeee....', '..eddcccdde...', '.eedceeecdde..', '.eddceeecddc..', '..cddcccddcc..', '..bcdddddccb..', '..bccbccbccb..', '..bccbccbccb.v', 'vbbccbccbccbbv', '.bb.bb..bb.bv.', '..............'], m)


def roca(ramp):
    def f(seed):
        rng = random.Random(seed)
        im = lienzo(18, 16)
        d = ImageDraw.Draw(im)
        for cx, cy, rx, ry in ((11, 9, 5, 5), (6, 10, 4.5, 4)):
            for y in range(16):
                for x in range(18):
                    dx, dy = (x - cx) / rx, (y - cy) / ry
                    if abs(dx) ** 2.6 + abs(dy) ** 2.6 <= 1:
                        t = 2.6 - 1.4 * dy - .9 * dx + (rng.random() < .1)
                        im.putpixel((x, y), ramp[max(0, min(4, int(t)))] + (255,))
        d.line([9, 7, 11, 10], fill=ramp[1])
        im = contorno(im)
        for x in (2, 3, 13, 15):
            im.putpixel((x, 14), VERDE[3] + (255,)); im.putpixel((x, 13), VERDE[4] + (255,))
        return im, 9, 14, 99, 7
    return f


def farola(_):
    h = HIERRO
    c = dict(a=h[0], b=h[1], c=h[2], d=h[3], y=hx('ffe9a0'), Y=hx('fffbe0'), o=hx('ffbe4d'))
    im = dibujo(['......a......', '.....aca.....', '....acbba....', '...accbbba...', '..aaaaaaaaa..', '...aoyYyoa...', '...ayYYYya...', '...ayYYYya...', '...aoyYyoa...', '....aoyoa....', '....aaaaa....', '.....aca.....', '..aa.aca.aa..', '.adcaacaacda.', '..aa.aca.aa..'] +
                ['.....aca.....', '.....acb.....'] * 7 + ['.....aca.....', '....adcba....', '....acbba....', '...adccbba...', '...aaaaaaa...'], c)
    return im, 6, 33, 13, 4


def banco(_):
    m = dict(a=TINTA, b=MADERA[1], c=MADERA[2], d=MADERA[3], e=MADERA[4], h=HIERRO[1], i=HIERRO[2])
    return dibujo(['.aaaaaaaaaaaaaaaa.', 'aeeeeeeeeeeeeeeeda', 'accccccccccccccccb'.replace('b', 'a'), 'aeddddddddddddddda', 'accccccccccccccc' + 'ca', 'ahbbbbbbbbbbbbbbha', 'aeeeeeeeeeeeeeeeea', 'adddddddddddddddda', 'acccccccccccccccca', 'aaaaaaaaaaaaaaaaaa', '.aia..........aia.', '.aha..........aha.', '.aaa..........aaa.'], m), 9, 12, 99, 9


def mesa(seed):
    """Table dressée (la terrasse, le repas du dimanche) : nappe à carreaux, plats."""
    rng = random.Random(seed)
    im = lienzo(18, 19)
    d = ImageDraw.Draw(im)
    a, b = rng.choice([(hx('f8efe0'), hx('d9534f')), (hx('f8efe0'), hx('4a86c5'))])
    d.rectangle([0, 1, 17, 17], fill=TINTA)
    for y in range(2, 17):
        for x in range(1, 17):
            c = b if (x // 2 + y // 2) % 2 else a
            im.putpixel((x, y), (tuple(int(q * .74) for q in c) if y > 12 else c) + (255,))
    d.ellipse([3, 3, 10, 9], fill=hx('c9bdb6')); d.ellipse([3, 2, 10, 8], fill=hx('fffaf0'))
    d.ellipse([5, 3, 8, 6], fill=rng.choice([hx('f0a53a'), hx('8fb84a'), hx('d86a3c')])); im.putpixel((6, 4), hx('ffe08a') + (255,))
    d.rectangle([12, 4, 14, 9], fill=hx('8c2a42')); d.line([12, 4, 12, 9], fill=hx('c4506a')); d.line([12, 3, 14, 3], fill=hx('fff2e0'))
    return im, 9, 17, 99, 9


def puesto(seed, flores=False):
    """Étal de marché : auvent rayé, caisses de fruits ou seaux de fleurs."""
    im = lienzo(18, 27)
    d = ImageDraw.Draw(im)
    raya = [hx('d9534f'), hx('fff4e0')] if seed % 2 else [hx('2a9d95'), hx('fff4e0')]
    d.rectangle([1, 10, 16, 25], fill=TINTA); d.rectangle([2, 10, 15, 15], fill=hx('3a2340'))
    d.rectangle([2, 16, 15, 24], fill=MADERA[2])
    for y in (19, 22):
        d.line([2, y, 15, y], fill=MADERA[1])
    d.line([2, 16, 15, 16], fill=MADERA[4])
    rng = random.Random(seed)
    for x in range(2, 16):
        for y in range(12, 16):
            c = rng.choice([ROSA[1], ROSA[2], hx('ffd23f'), VERDE[3], hx('fff4e0')] if flores else [hx('f5891f'), hx('ffc45c'), hx('d9534f'), hx('9cc24e')])
            if y > 12 or x % 3:
                im.putpixel((x, y), c + (255,))
    for x in range(18):
        c = raya[(x // 3) % 2]
        for y in range(1, 10 + ((x % 3) == 1)):
            im.putpixel((x, y), (tuple(int(q * .82) for q in c) if y > 6 else c) + (255,))
    d.line([0, 0, 17, 0], fill=TINTA); d.line([0, 1, 0, 9], fill=TINTA); d.line([17, 1, 17, 9], fill=TINTA)
    return im, 9, 25, 16, 9


def buzon(_):
    c = dict(a=TINTA, y=hx('f7c531'), Y=hx('ffe27a'), o=hx('d2901a'), k=hx('4a2c3f'), r=hx('c43d4a'))
    return dibujo(['...aaaaaaaa...', '..aYYYyyyyoa..', '.aYYyyyyyyyoa.', '.aYyyyyyyyyoa.', '.aYkkkkkkkyoa.', '.aYyyyyyyyyoa.', '.aYyrrrrryyoa.', '.aYyrrrrryyoa.', '.aYyyyyyyyyoa.', '.aYyyyyyyyyoa.', '.aYyyyyyyyyoa.', '.aYyyyyyyyyoa.', '.aYyyyyyyyyoa.', '.aooooooooooa.', 'akkkkkkkkkkkka', 'aaaaaaaaaaaaaa'], c), 7, 15, 99, 7


def papelera(_):
    c = dict(a=HIERRO[0], b=HIERRO[1], c=HIERRO[2], d=HIERRO[3])
    return dibujo(['...aaaaaa...', '.aadddddcaa.', 'adaaaaaaaaca', 'adbaaaaaabca', '.adccccccba.', '.adcacacaba.', '.adcacacaba.', '.adcacacaba.', '.adcacacaba.', '.adcacacaba.', '.adccccccba.', '..aaaaaaaa..'], c), 6, 11, 99, 6


def cartel(_):
    m = dict(a=TINTA, b=MADERA[1], c=MADERA[2], d=MADERA[3], e=MADERA[4], w=hx('fff1dc'), s=hx('b89a86'))
    return dibujo(['.aaaaaaaaaaaaaa.', 'aeeeeeeeeeeeeeda', 'aewwwwwwwwwwwwca', 'aewsssswssswswca', 'aewwwwwwwwwwwwca', 'aewssswsssswwwca', 'aewwwwwwwwwwwwca', 'adcccccccccccccb'.replace('b', 'a'), '.aaaaaaaaaaaaaa.', '...ada....ada...', '...aca....aca...', '...aca....aca...', '...aba....aba...', '...aaa....aaa...'], m), 8, 13, 99, 8


# ---------------------------------------------------------------- architecture

def tejado(d, x0, y0, w, h, ramp=TEJA, sub=0):
    """Toit de tuiles canal : des rangs qui se chevauchent, chaque tuile ronde éclairée à gauche."""
    a, b, c, e, f, g = ramp
    for x in range(w):
        k = (x + sub) % 4
        col = (c, f if k == 1 else e, e, b)[k] if k != 1 else f
        for y in range(h):
            r = (y + (2 if (x + sub) // 4 % 2 else 0)) % 6
            q = col
            if r == 5:
                q = a if k == 3 else b
            elif r == 0 and k in (1, 2):
                q = g if k == 1 else f
            d.point((x0 + x, y0 + y), fill=q)


def ventana(d, x, y, w, h, marco, flores=None, reja=False):
    d.rectangle([x - 2, y - 2, x + w + 1, y + h + 1], fill=marco)
    d.rectangle([x - 1, y - 1, x + w, y + h], fill=TINTA)
    d.rectangle([x, y, x + w - 1, y + h - 1], fill=hx('3d5f86'))
    d.polygon([(x, y), (x + w - 2, y), (x, y + h - 2)], fill=hx('8fc6dc'))
    d.point([(x, y), (x + 1, y), (x, y + 1)], fill=hx('e6fbff'))
    d.line([x + w // 2, y, x + w // 2, y + h - 1], fill=TINTA)
    if reja:
        for k in range(x, x + w, 2):
            d.line([k, y, k, y + h], fill=HIERRO[1])
        d.line([x - 1, y + h // 2, x + w, y + h // 2], fill=HIERRO[1])
    d.line([x - 2, y + h + 1, x + w + 1, y + h + 1], fill=hx('b9a6ac'))
    if flores:
        d.rectangle([x - 2, y + h, x + w + 1, y + h + 2], fill=BARRO[1]); d.line([x - 2, y + h + 2, x + w + 1, y + h + 2], fill=BARRO[0])
        for k in range(x - 2, x + w + 2):
            d.point((k, y + h - 1), fill=VERDE[3 if k % 2 else 2])
            if k % 3 != 1:
                d.point((k, y + h - 2 + (k % 2)), fill=flores[1 + k % 2])


def contraventanas(d, x, y, w, h, col):
    osc = tuple(int(c * .68) for c in col)
    for bx in (x - 5, x + w + 1):
        d.rectangle([bx, y - 1, bx + 3, y + h], fill=col)
        d.line([bx + 3, y - 1, bx + 3, y + h], fill=osc)
        for k in range(y + 1, y + h, 2):
            d.line([bx, k, bx + 2, k], fill=osc)


def puerta(d, cx, base, col, w=10, h=18, arco=True, piedra=PIEDRA):
    x, y = cx - w // 2, base - h
    osc, cla = tuple(int(c * .68) for c in col), tuple(min(255, int(c * 1.25)) for c in col)
    if arco:
        d.ellipse([x - 3, y - 3, x + w + 2, y + w + 2], fill=piedra[4]); d.arc([x - 3, y - 3, x + w + 2, y + w + 2], 180, 360, fill=piedra[2])
        d.rectangle([x - 3, y + w // 2, x + w + 2, base - 1], fill=piedra[4])
        d.ellipse([x - 1, y - 1, x + w, y + w], fill=TINTA)
        d.rectangle([x - 1, y + w // 2, x + w, base - 1], fill=TINTA)
        d.ellipse([x, y, x + w - 1, y + w - 1], fill=col)
    else:
        d.rectangle([x - 3, y - 3, x + w + 2, base - 1], fill=piedra[4]); d.rectangle([x - 1, y - 1, x + w, base - 1], fill=TINTA)
    d.rectangle([x, y + (w // 2 if arco else 0), x + w - 1, base - 1], fill=col)
    d.line([x, y + 5, x, base - 1], fill=cla); d.line([x + w - 1, y + 5, x + w - 1, base - 1], fill=osc)
    d.line([x + w // 2, y, x + w // 2, base - 1], fill=osc)
    for k in range(base - 4, y + 5, -5):
        d.line([x + 2, k, x + w // 2 - 2, k], fill=osc); d.line([x + w // 2 + 2, k, x + w - 3, k], fill=osc)
    d.point([(x + w // 2 - 2, base - 8), (x + w // 2 + 2, base - 8)], fill=hx('ffd23f'))
    d.rectangle([x - 4, base - 1, x + w + 3, base], fill=piedra[3]); d.line([x - 4, base, x + w + 3, base], fill=piedra[1])


ESTILOS = [   # mur, zócalo (bas peint), encadrements, volets, porte
    dict(muro='fbf3e4', zoc='e0a33e', marco='f0c878', cont='3f7f78', puerta='2f7a74'),
    dict(muro='f8efe6', zoc='4f86c6', marco='8fb7de', cont='3767a8', puerta='3767a8'),
    dict(muro='f3cf8e', zoc='c9824a', marco='fdf0d6', cont='7a4636', puerta='7a4636'),
    dict(muro='fbf3e4', zoc='b9584a', marco='e2a27e', cont='4d8450', puerta='8a4a3a'),
    dict(muro='f2b99c', zoc='c1705a', marco='fdf0e0', cont='3f7f78', puerta='6b3b3a'),
]


def cortar(s, rng):
    """Coupe une longue façade en maisons de 4 à 7 cases ; une porte ne tombe jamais sur une coupure."""
    out, i = [], 0
    if 'reloj' in s:                # la gare : les 5 cases autour de ses deux horloges
        k = s.index('reloj') - 1
        return cortar(s[:k], rng) + [(k, 5)] + [(k + 5 + a, n) for a, n in cortar(s[k + 5:], rng)] if s else []
    while i < len(s):
        resto = len(s) - i
        ok = [n for n in (4, 5, 6) if resto - n >= 4 and s[i + n - 1] != 'puerta' and s[i + n] != 'puerta']
        n = rng.choice(ok) if resto > 7 and ok else resto
        out.append((i, n))
        i += n
    return out


def edificio(fach, seed, tipo=None, estilos=ESTILOS):
    """Une maison complète, trois cases de haut : toit, façade, et ce que l'élève y a déjà vu (portes, horloges)."""
    rng = random.Random(seed)
    W, H = len(fach) * T, 3 * T
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    e = {k: hx(v) for k, v in estilos[seed % len(estilos)].items()}
    # deux étages (toit court) une fois sur deux, quand la maison est assez large
    alta = tipo in ('estacion', 'escuela') or tipo is None and len(fach) >= 4 and rng.random() < .5
    techo = 15 if alta else 21
    if tipo == 'estacion':
        e = {k: hx(v) for k, v in dict(muro='f0c98a', zoc='b9584a', marco='fdf3df', cont='8a4a3a', puerta='7a3b3a').items()}
    if tipo == 'escuela':
        e = {k: hx(v) for k, v in dict(muro='c9745a', zoc='8d4a48', marco='fbeed8', cont='3f7f78', puerta='2f7a74').items()}
    if tipo == 'restaurante':
        e = {k: hx(v) for k, v in dict(muro='fbf3e4', zoc='2a9d95', marco='f0c878', cont='2a7f78', puerta='a8483f').items()}
    muro = e['muro']
    d.rectangle([0, techo - 3, W - 1, H - 1], fill=muro)
    if tipo == 'escuela':             # briques
        for y in range(techo, H, 3):
            d.line([0, y, W, y], fill=hx('b5624e'))
            for x in range((y // 3 % 2) * 3, W, 7):
                d.line([x, y - 2, x, y - 1], fill=hx('b5624e'))
    else:                             # chaux : taches légères et un peu de crépi tombé
        for _ in range(W // 5):
            x, y = rng.randrange(W), rng.randrange(techo + 4, H - 7)
            d.line([x, y, x + rng.randrange(1, 4), y], fill=tuple(int(c * .95) for c in muro))
        for _ in range(W // 40):
            x, y = rng.randrange(4, W - 8), rng.randrange(techo + 5, H - 10)
            d.rectangle([x, y, x + 3, y + 1], fill=hx('d99b72')); d.line([x + 1, y + 2, x + 2, y + 2], fill=hx('d99b72')); d.line([x, y - 1, x + 3, y - 1], fill=tuple(int(c * .85) for c in muro))
    d.rectangle([W - 3, techo, W - 1, H - 1], fill=tuple(int(c * k) for c, k in zip(muro, (.86, .82, .88))))
    # zócalo
    z = e['zoc']
    d.rectangle([0, H - 6, W - 1, H - 1], fill=z); d.line([0, H - 6, W, H - 6], fill=tuple(min(255, int(c * 1.2)) for c in z)); d.line([0, H - 1, W, H - 1], fill=tuple(int(c * .6) for c in z))
    if seed % len(ESTILOS) == 1 or tipo == 'restaurante':     # azulejos en bas du mur
        for x in range(0, W, 4):
            d.point([(x + 1, H - 4), (x + 2, H - 3), (x + 1, H - 2), (x, H - 3)], fill=hx('fff4dc'))
    base = H - 1
    for i, f in enumerate(fach):
        cx = i * T + T // 2
        flor = rng.choice([ROSA, rampa('9e2434 dd3f45 ff8a78 ffc2a8')])
        if f in ('puerta', 'puerta-madera'):
            puerta(d, cx, base, e['puerta'], w=12 if tipo in ('estacion', 'escuela') else 10, h=19)
        elif f == 'reloj':
            d.ellipse([cx - 7, techo + 5, cx + 6, techo + 18], fill=TINTA); d.ellipse([cx - 6, techo + 6, cx + 5, techo + 17], fill=hx('fffaf0'))
            d.arc([cx - 6, techo + 6, cx + 5, techo + 17], 0, 360, fill=hx('d9a441'))
            d.line([cx, techo + 12, cx, techo + 8], fill=TINTA); d.line([cx, techo + 12, cx + 2, techo + 13], fill=hx('c43d4a'))
        elif alta:
            c = e['cont']
            ventana(d, cx - 3, techo + 5, 6, 6, e['marco'])
            ventana(d, cx - 3, H - 17, 6, 8, e['marco'], flor if rng.random() < .6 and tipo is None else None, reja=tipo is None)
            if tipo is None:
                contraventanas(d, cx - 3, techo + 5, 6, 6, c)
        elif f in ('ventana', 'pared-i', 'pared-d') or tipo or rng.random() < .35:
            bajo = 3 if tipo else 0               # sous l'auvent du restaurant
            ventana(d, cx - 3, H - 20 + bajo, 6, 9, e['marco'], None if tipo else flor)
            if not tipo:
                contraventanas(d, cx - 3, H - 20, 6, 9, e['cont'])
        else:                                # mur nu : pots accrochés, comme dans un patio
            for px, py in ((cx - 5, H - 19), (cx + 2, H - 14)):
                d.rectangle([px, py, px + 3, py + 2], fill=BARRO[2]); d.line([px, py + 3, px + 3, py + 3], fill=BARRO[0])
                d.line([px - 1, py - 1, px + 4, py - 1], fill=VERDE[3]); d.point([(px, py - 2), (px + 3, py - 2), (px + 1, py - 3)], fill=flor[2]); d.point([(px + 2, py - 2), (px + 1, py - 2)], fill=flor[1])
                d.point([(px - 1, py), (px + 4, py)], fill=VERDE[2])
    # ombre du toit sur le mur, puis le toit
    a = np.array(im).astype(float)
    a[techo - 1:techo + 4, :, :3] *= np.array([.72, .64, .78])
    im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im)
    d.rectangle([0, techo - 1, W - 1, techo + 1], fill=TINTA)
    for x in range(0, W, 4):                 # bout rond des tuiles
        d.rectangle([x, techo - 1, x + 2, techo], fill=TEJA[3]); d.point((x + 1, techo - 1), fill=TEJA[4]); d.point((x + 1, techo + 1), fill=TEJA[1])
    tejado(d, 0, 2, W, techo - 3, sub=seed % 4)
    d.rectangle([0, 0, W - 1, 2], fill=TEJA[1]); d.line([0, 0, W, 0], fill=TINTA)
    for x in range(1, W - 1, 5):             # faîtage
        d.line([x, 1, x + 3, 1], fill=TEJA[5]); d.line([x, 2, x + 3, 2], fill=TEJA[3])
    d.line([0, 0, 0, H - 1], fill=TINTA); d.line([W - 1, 0, W - 1, H - 1], fill=TINTA)
    humo = None
    if tipo is None and rng.random() < .6:   # cheminée blanchie
        x = rng.randrange(6, W - 14)
        d.rectangle([x, 1, x + 8, 11], fill=TINTA); d.rectangle([x + 1, 2, x + 7, 10], fill=hx('f3e6d3')); d.rectangle([x + 6, 2, x + 7, 10], fill=hx('c4b1b4'))
        d.rectangle([x + 1, 2, x + 7, 3], fill=TEJA[3]); d.line([x + 2, 2, x + 6, 2], fill=TINTA)
        humo = (x + 4, 1)
    if tipo == 'restaurante':                # auvent rayé
        for x in range(4, W - 4):
            c = hx('fff4e0') if (x // 5) % 2 else hx('d9534f')
            for y in range(techo + 3, techo + 9 + (x % 5 in (1, 2, 3))):
                d.point((x, y), fill=tuple(int(q * (.8 if y > techo + 7 else 1)) for q in c))
        d.line([4, techo + 2, W - 5, techo + 2], fill=TINTA)
    # bougainvillée qui grimpe sur un coin
    if tipo is None and rng.random() < .55:
        izq = rng.random() < .5
        g = follaje(17, 34, VERDE, seed + 9, lambda x, y: y < 14 and x < 15 or abs(x - (4 if izq else 13)) < 3.2, r=(1.8, 3), densidad=1.4, flores=ROSA[:3])
        im.alpha_composite(g if izq else g.transpose(Image.FLIP_LEFT_RIGHT), (0 if izq else W - 17, techo - 2))
    return im, humo


def arcos(n):
    """Le grand bâtiment aux arcs bicolores : trois cases de haut, n arcs."""
    W = n * T
    im = Image.new('RGBA', (W, 48), hx('ecd3a6') + (255,))
    d = ImageDraw.Draw(im)
    tejado(d, 0, 2, W, 9); d.line([0, 0, W, 0], fill=TINTA); d.rectangle([0, 1, W, 2], fill=TEJA[4])
    d.rectangle([0, 11, W, 12], fill=TINTA); d.rectangle([0, 13, W, 14], fill=hx('b98f6c'))
    for x in range(0, W, 8):                 # frise
        d.polygon([(x + 1, 18), (x + 3, 16), (x + 5, 18), (x + 3, 20)], fill=hx('c4674a')); d.point((x + 7, 18), fill=AZUL)
    d.line([0, 15, W, 15], fill=hx('fbeecb')); d.line([0, 21, W, 21], fill=hx('c9a377'))
    for i in range(n):
        cx, cy = i * T + 7.5, 33
        for y in range(22, 47):
            for x in range(i * T, i * T + T):
                dx, dy = x - cx, y - cy
                r = math.hypot(dx, dy)
                if y <= cy + 3 and r <= 5.2 or y > cy + 3 and abs(dx) <= 4:
                    t = (46 - y) / 24
                    c = tuple(int(a + (b - a) * t) for a, b in zip(hx('6b4560'), hx('2a1838')))
                    if y > 40 and abs(dx) < 3:       # la lumière du dehors sur le sol
                        c = hx('8d5d63')
                elif y <= cy + 3 and r <= 8.6:
                    c = hx('c4474a') if int((math.degrees(math.atan2(dy, dx)) + 360) / 24) % 2 else hx('fbeed8')
                    if r > 7.8:
                        c = tuple(int(q * .82) for q in c)
                else:
                    continue
                d.point((x, y), fill=c)
        for x in (i * T, i * T + T - 1):     # colonnes de marbre
            d.line([x, 37, x, 46], fill=hx('fdf6e6') if x % T else hx('b9a6b4'))
            d.line([max(0, x - 1), 36, x + 1, 36], fill=hx('d9a441'))
    d.line([0, 47, W, 47], fill=hx('8d6a63')); d.line([0, 0, 0, 47], fill=TINTA); d.line([W - 1, 0, W - 1, 47], fill=TINTA)
    return im


def sillares(d, x0, y0, w, h, ramp, seed):
    """Mur de pierres de taille."""
    rng = random.Random(seed)
    d.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=ramp[1])
    for j, y in enumerate(range(y0, y0 + h, 5)):
        for x in range(x0 - (j % 2) * 5, x0 + w, 10):
            a, b, c, e = max(x, x0), y, min(x + 8, x0 + w - 1), min(y + 3, y0 + h - 1)
            if a > c:
                continue
            d.rectangle([a, b, c, e], fill=ramp[rng.choice((2, 2, 2, 3))]); d.line([a, b, c, b], fill=ramp[4 if rng.random() < .5 else 3])


ROJA = rampa('5b2a38 8a4240 b4604c cf8262 e8ab82 f7d0a4')


def almenas(d, x0, y0, w, ramp):
    for x in range(x0, x0 + w - 3, 8):
        d.rectangle([x, y0, x + 5, y0 + 6], fill=TINTA); d.rectangle([x + 1, y0 + 1, x + 4, y0 + 6], fill=ramp[3]); d.line([x + 1, y0 + 1, x + 4, y0 + 1], fill=ramp[5]); d.line([x + 4, y0 + 2, x + 4, y0 + 6], fill=ramp[2])


def torre(w, h):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = rampa('6b5a6e 9b8488 c9a98c e2c79c f3e0b6 fff6da')
    almenas(d, 0, 0, w + 2, r)
    d.rectangle([0, 6, w - 1, h - 1], fill=TINTA); sillares(d, 1, 7, w - 2, h - 7, r, 4)
    d.rectangle([1, 11, w - 2, 12], fill=AZUL); d.line([1, 11, w - 2, 11], fill=AZUL2)
    for x in range(3, w - 3, 6):
        d.point([(x, 11), (x + 1, 12)], fill=hx('fff4dc'))
    a = np.array(im).astype(float); x = np.arange(w)
    a[7:, :, :3] *= (1.05 - .38 * (x / w) ** 1.6)[None, :, None]
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    puerta(d, w // 2, h - 1, MADERA[1], 10, 16, piedra=r)
    return im


# ---------------------------------------------------------------- la carte

class Pintor:
    def __init__(self, ruta):
        self.m = json.loads(ruta.read_text())
        self.id = ruta.stem
        self.seed = int(hashlib.md5(self.id.encode()).hexdigest()[:6], 16)
        ts = self.m['tilesets'][0]
        nombres = eval(open(ROOT / 'src/world/graficos.ts').read().split('TESELAS = ')[1].split(';')[0])
        self.w, self.h = self.m['width'], self.m['height']
        capa = lambda n: next(l['data'] for l in self.m['layers'] if l['name'] == n)
        leer = lambda n: [[(nombres[g - ts['firstgid']] if g else '') for g in capa(n)[y * self.w:(y + 1) * self.w]] for y in range(self.h)]
        self.suelo, self.alto = leer('suelo'), leer('alto')
        self.zonas = [(o['name'], o['x'] // T, o['y'] // T, o['width'] // T, o['height'] // T) for o in self.m['layers'][3]['objects'] if o['type'] == 'zona']
        self.luces, self.fuentes, self.humos = [], [], []
        self.W, self.H = self.w * T, self.h * T
        self.fiesta = self.id == 'pueblo'       # le quartier de la famille fête le Día de Muertos (scripts/fiesta.py)
        self.sombra = np.zeros((self.H, self.W), bool)

    def en(self, y, x, capa=None):
        return (capa or self.alto)[y][x] if 0 <= y < self.h and 0 <= x < self.w else None

    def mascara(self, f):
        return np.kron(np.array([[bool(f(y, x)) for x in range(self.w)] for y in range(self.h)]), np.ones((T, T), bool)).astype(bool)

    # ---- sols
    def pintar_suelo(self):
        W, H, s = self.W, self.H, self.seed
        fam = lambda n: 'cesped' if n in ('cesped', 'cesped2', 'flores') else 'calle' if n in ('calle', 'raya-h', 'raya-v', 'cebra') else n
        mat = [[fam(self.suelo[y][x]) for x in range(self.w)] for y in range(self.h)]
        n1, n2 = ruido(W, H, 5, s), ruido(W, H, 2.5, s + 1)
        n0 = ruido(W, H, 13, s + 40)
        blandos = ['adoquin', 'cesped', 'camino']
        puntos = []
        for k in blandos:
            m = Image.fromarray(np.pad(self.mascara(lambda y, x: mat[y][x] == k), 16, mode='edge').astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(4.2))
            p = np.asarray(m, float)[16:-16, 16:-16] / 255
            puntos.append(p + (.0 if k == 'adoquin' else (n0 - .5) * .45 + (n1 - .5) * .35 + (n2 - .5) * .2) * (p > .02))
        cual = np.argmax(np.stack(puntos), 0)
        duro = self.mascara(lambda y, x: mat[y][x] not in blandos)
        cesped, camino = (cual == 1) & ~duro, (cual == 2) & ~duro
        img = np.zeros((H, W, 3), float)
        yy, xx = np.mgrid[0:H, 0:W]
        rng = np.random.default_rng(s)

        # pavés : des pierres rondes, qui s'effacent par endroits sous le sable clair
        gw, gh = W // 7 + 3, H // 6 + 3
        jx, jy, tono = rng.random((gh, gw)) * 3.4, rng.random((gh, gw)) * 2.6, rng.random((gh, gw))
        d1, d2, quien = np.full((H, W), 99.), np.full((H, W), 99.), np.zeros((H, W))
        for oy in (-1, 0, 1):
            for ox in (-1, 0, 1):
                gy, gx = np.clip(yy // 6 + oy + 1, 0, gh - 1), np.clip(xx // 7 + ox + 1, 0, gw - 1)
                px, py = (gx - 1) * 7 + 1.8 + jx[gy, gx] + (gy % 2) * 3, (gy - 1) * 6 + 1.6 + jy[gy, gx]
                dd = np.hypot(xx - px, (yy - py) * 1.15)
                mejor = dd < d1
                d2 = np.where(mejor, d1, np.minimum(d2, dd)); quien = np.where(mejor, tono[gy, gx], quien); d1 = np.where(mejor, dd, d1)
        junta = d2 - d1 < 1.15
        arena = ruido(W, H, 38, s + 2) * .7 + ruido(W, H, 9, s + 3) * .3
        piedra = np.choose((quien * 4).astype(int), [np.full((H, W), i) for i in range(4)])
        P = np.array(rampa('e6cfae ead6b8 e2c9a7 eddcc2'))
        img[:] = P[piedra]
        luz = junta & corre(~junta, -1, 0)
        img[junta] = hx('d3b591')
        img[corre(junta, 1, 0) & ~junta] = hx('f4e6cf')
        liso = arena > .56
        img[liso] = hx('e9d3b2')
        img[(arena > .53) & ~(arena > .56) & ~junta] = hx('e6cfae')
        img[liso & (rng.random((H, W)) < .012)] = hx('d3b591')

        # terre battue
        C = np.array(rampa('b98a5e c79a6b d4aa7a'))
        q = (ruido(W, H, 7, s + 5) * .6 + ruido(W, H, 3, s + 6) * .4)
        img[camino] = C[np.clip(((q - .3) * 6).astype(int), 0, 2)][camino]
        img[camino & (rng.random((H, W)) < .02)] = hx('9c6f4c')
        img[camino & (rng.random((H, W)) < .012)] = hx('ecd0a4')
        borde = camino & ~(corre(camino, 1, 0) & corre(camino, 1, 1))
        img[borde] = hx('a5764f')

        # herbe : deux tons en larges taches, brins, petites fleurs
        G = np.array(rampa('78a94c 86b653 94c25a'))
        q = ruido(W, H, 22, s + 7) * .65 + ruido(W, H, 6, s + 8) * .35
        img[cesped] = G[np.clip(((q - .34) * 9).astype(int), 0, 2)][cesped]
        r2 = random.Random(s)
        for _ in range(int(cesped.sum() / 42)):
            x, y = r2.randrange(2, W - 3), r2.randrange(3, H - 2)
            if cesped[y - 2:y + 1, x - 1:x + 3].all():
                osc, cla = hx('5f9345'), hx('b2d56c')
                if r2.random() < .6:
                    img[y, x] = osc; img[y - 1, x - 1] = osc; img[y - 1, x + 1] = cla; img[y, x + 1] = osc
                else:
                    img[y, x] = cla; img[y - 1, x] = cla; img[y, x + 1] = osc
        for y in range(self.h):
            for x in range(self.w):
                n = 5 if self.suelo[y][x] == 'flores' else 1 if mat[y][x] == 'cesped' and r2.random() < .22 else 0
                col = r2.choice([ROSA[2], hx('fff6e0'), hx('ffd84f'), hx('b79aef')])
                for _ in range(n):
                    px, py = x * T + r2.randrange(2, 13), y * T + r2.randrange(2, 13)
                    if cesped[py, px] and cesped[py + 2, px]:
                        for ax, ay in ((0, -1), (-1, 0), (1, 0), (0, 1)):
                            img[py + ay, px + ax] = col
                        img[py, px] = hx('f2a51c') if col != hx('ffd84f') else hx('fff6e0')
                        img[py + 2, px] = hx('5f9345')
        # l'herbe dépasse un peu : liseré clair en haut, ombre au pied
        fuera = ~cesped
        img[cesped & (corre(fuera, 1, 0) | corre(fuera, 1, 1))] = hx('a9cf66')
        img[cesped & (corre(fuera, -1, 0) | corre(fuera, -1, 1))] = hx('568a42')
        pie = fuera & (corre(cesped, 1, 0) | corre(cesped, 2, 0))
        img[pie] *= (.84, .78, .84)

        # dallage de la place : octogones clairs et cabochons, bordés d'une frise
        plaza = self.mascara(lambda y, x: mat[y][x] == 'baldosa')
        if plaza.any():
            dentro = Image.fromarray(plaza.astype(np.uint8) * 255)
            capas = [plaza]
            for _ in range(8):
                p = np.pad(capas[-1], 1, constant_values=True)
                capas.append(capas[-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
            u, v = xx % 12, yy % 12
            esq = np.minimum(u, 12 - u) + np.minimum(v, 12 - v)
            tn = rng.random((H // 12 + 2, W // 12 + 2))[yy // 12, xx // 12]
            base = np.where(tn[..., None] < .33, np.array(hx('e7cdb4')), np.where(tn[..., None] < .7, np.array(hx('ecd6be')), np.array(hx('e2c5aa'))))
            base = np.where(((u == 0) | (v == 0))[..., None], np.array(hx('cfa98c')), base)
            base = np.where(((u == 1) & (v > 0) | (v == 1) & (u > 0))[..., None], np.array(hx('f5e5d0')), base)
            base = np.where((esq <= 3)[..., None], np.array(hx('c4704f')), base)
            base = np.where((esq == 3)[..., None], np.array(hx('cfa98c')), base)
            base = np.where((esq <= 1)[..., None], np.array(hx('dc9066')), base)
            img[plaza] = base[plaza]
            franja = plaza & ~capas[7]
            img[franja] = hx('d8b697')
            az = franja & capas[2] & ~capas[5]
            img[az] = hx('f4e7d2')
            img[az & ((xx + yy) % 6 < 3)] = hx('5f8fc4')
            img[az & ((xx + yy) % 6 == 0)] = hx('3b66a6')
            img[plaza & ~capas[1]] = hx('b48a78'); img[capas[1] & ~capas[2]] = hx('f3e0c8')

        # rue : petits pavés gris-mauve, trottoir clair
        calle = self.mascara(lambda y, x: mat[y][x] == 'calle')
        if calle.any():
            fila = yy // 5; u = (xx + (fila % 2) * 4) % 8
            tn = rng.random((H // 5 + 2, W // 8 + 3))[fila, (xx + (fila % 2) * 4) // 8]
            c = np.array(rampa('8c8399 958ca1 837a92 9d94a8'))[(tn * 4).astype(int)]
            c = np.where(((yy % 5 == 0) | (u == 0))[..., None], np.array(hx('776e88')), c)
            c = np.where(((yy % 5 == 1) & (u > 0))[..., None], np.minimum(255, c * 1.07), c)
            img[calle] = c[calle]
            e = [calle]
            for _ in range(4):
                p = np.pad(e[-1], 1, constant_values=True)
                e.append(e[-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
            bord = calle & ~e[3]
            img[bord] = hx('d6cbc6'); img[bord & ((xx % 12 == 0) & (yy % 12 < 16)) ] = hx('b3a5ab')
            img[calle & ~e[1]] = hx('efe6da'); img[e[2] & ~e[3]] = hx('6a6079')
            for y in range(self.h):
                for x in range(self.w):
                    n, X, Y = self.suelo[y][x], x * T, y * T
                    if n == 'cebra':
                        for k in range(1, 16, 5):
                            img[Y + k:Y + k + 3, X + 1:X + 15] = hx('efe9e6'); img[Y + k + 2, X + 1:X + 15] = hx('c9c0cc')
                    if n == 'raya-h':
                        img[Y + 7:Y + 9, X + 2:X + 13] = hx('e6dfe0')
                    if n == 'raya-v':
                        img[Y + 2:Y + 13, X + 7:X + 9] = hx('e6dfe0')
        self.cesped = cesped
        self.img = img

    # ---- eau
    def pintar_agua(self):
        visto = set()
        es = lambda y, x: (self.en(y, x) or '').startswith('agua') or self.en(y, x, self.suelo) == 'puente'
        for y in range(self.h):
            for x in range(self.w):
                if not es(y, x) or (y, x) in visto:
                    continue
                pila, comp = [(y, x)], []
                visto.add((y, x))
                while pila:
                    a, b = pila.pop(); comp.append((a, b))
                    for c in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if es(*c) and c not in visto:
                            visto.add(c); pila.append(c)
                x0, x1, y0, y1 = min(b for _, b in comp), max(b for _, b in comp) + 1, min(a for a, _ in comp), max(a for a, _ in comp) + 1
                (self.rio if x1 - x0 > 8 else self.fuente)(x0 * T, y0 * T, (x1 - x0) * T, (y1 - y0) * T)

    def ondas(self, x0, y0, w, h, seed):
        """Couleur de l'eau : profonde au nord (l'ombre du quai), claire au sud, avec de courtes vagues."""
        rng = random.Random(seed)
        n = ruido(w, h, 14, seed) * .5
        t = np.mgrid[0:h, 0:w][0] / h * 1.5 + n + .35
        a = np.array(AGUA)[np.clip(t.astype(int), 0, 2)].astype(float)
        for _ in range(w * h // 70):
            x, y, l = rng.randrange(1, max(2, w - 7)), rng.randrange(3, h - 1), rng.randrange(2, 6)
            a[y, x:x + l] = AGUA[3 if rng.random() < .75 else 4]
            a[y - 1, x + 1:x + l - 1] = AGUA[2]
        self.img[y0:y0 + h, x0:x0 + w] = a

    def rio(self, x0, y0, w, h):
        self.ondas(x0, y0, w, h, self.seed + 11)
        I = self.img
        im = Image.new('RGBA', (w, 9)); d = ImageDraw.Draw(im)
        sillares(d, 0, 0, w, 9, PIEDRA, 5); d.rectangle([0, 0, w, 2], fill=PIEDRA[4]); d.line([0, 0, w, 0], fill=PIEDRA[5]); d.line([0, 3, w, 3], fill=PIEDRA[0])
        for x in range(0, w, 11):
            d.line([x, 0, x, 2], fill=PIEDRA[2])
        rng = random.Random(3)
        for _ in range(w // 14):              # mousse et herbes du quai
            x = rng.randrange(w); d.line([x, 4, x, 4 + rng.randrange(1, 5)], fill=VERDE[2]); d.point((x + 1, 4), fill=VERDE[3])
        I[y0:y0 + 9, x0:x0 + w] = np.array(im)[..., :3]
        I[y0 + 9:y0 + 12, x0:x0 + w] *= (.7, .72, .82)
        for x in range(x0, x0 + w):
            if (x // 3 + x // 7) % 3:
                I[y0 + 9, x] = AGUA[4]
        I[y0 + h - 4:y0 + h, x0:x0 + w] = PIEDRA[4]; I[y0 + h - 4, x0:x0 + w] = PIEDRA[5]; I[y0 + h - 1, x0:x0 + w] = PIEDRA[1]
        I[y0 + h - 5, x0:x0 + w] = AGUA[4]
        I[y0 + h - 3:y0 + h - 1, x0 + 5:x0 + w:11] = PIEDRA[2]
        # nénuphars et roseaux
        for _ in range(w // 45):
            x, y = x0 + rng.randrange(8, w - 12), y0 + rng.randrange(14, h - 9)
            if self.en(y // T, x // T, self.suelo) == 'puente' or self.en(y // T, x // T + 1, self.suelo) == 'puente':
                continue
            for dx, dy, c in ((0, 0, 3), (1, 0, 4), (2, 0, 4), (3, 0, 3), (-1, 1, 2), (0, 1, 3), (1, 1, 3), (2, 1, 3), (3, 1, 3), (4, 1, 2), (0, 2, 2), (1, 2, 2), (2, 2, 2), (3, 2, 2)):
                I[y + dy, x + dx] = VERDE[c]
            if rng.random() < .5:
                I[y - 1, x + 1] = ROSA[3]; I[y, x + 1] = ROSA[2]; I[y, x + 2] = ROSA[3]

    def fuente(self, x0, y0, w, h):
        yy, xx = np.mgrid[0:h, 0:w]
        r, b = (7, 5) if w >= 48 else (6, 3)
        qx, qy = np.abs(xx + .5 - w / 2) - (w / 2 - r), np.abs(yy + .5 - (h - 4) / 2) - ((h - 4) / 2 - r)
        sd = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
        fondo = self.img[y0:y0 + h, x0:x0 + w].copy()
        self.ondas(x0, y0, w, h, self.seed + 21 + x0)
        a = self.img[y0:y0 + h, x0:x0 + w]
        sdb = np.roll(sd, 4, 0); sdb[:4] = 9          # la face avant du bassin
        frente = (sdb < 0) & (sd >= 0)
        a[(sd >= 0)] = fondo[sd >= 0]
        a[frente] = hx('f4e7d2'); a[frente & (xx % 6 < 3)] = AZUL; a[frente & (xx % 6 == 1)] = AZUL2
        a[(sdb < 0) & (sdb >= -1.1) & (sd >= 0)] = TINTA
        a[(sd < 0) & (sd >= -b)] = PIEDRA[4]
        a[(sd < -1) & (sd >= -2)] = PIEDRA[5]
        a[(sd < 0) & (sd >= -b) & ((xx + yy) % 9 == 0)] = PIEDRA[3]
        a[(sd < 0) & (sd >= -1)] = PIEDRA[1]
        a[(sd < -b) & (sd >= -b - 1)] = TINTA
        a[(sd < -b - 1) & (sd >= -b - 3) & (yy < h / 2)] *= (.68, .72, .84)
        a[(sd < -b - 1) & (sd >= -b - 2) & (yy > h / 2)] = AGUA[4]
        self.img[y0:y0 + h, x0:x0 + w] = a
        # vasque centrale
        g = w >= 48
        p = dict(a=TINTA, b=PIEDRA[1], c=PIEDRA[2], d=PIEDRA[3], e=PIEDRA[4], f=PIEDRA[5], w=AGUA[3], W=AGUA[5])
        filas = (['.......aa.......', '......aWWa......', '......aeda......', '...aaaawwaaaa...', '..afWwwwwwwwca..', '...aeeddddcba...', '....aaedcaa.....', '......aeca......', '......aeca......', '.aaaaaawwaaaaaa.', 'afWwwwwwwwwwwwca', 'aefWwwwwwwwwwcba', '.aeeeddddddccba.', '..aaaeddddcaaa..', '.....aedcca.....', '.....aedcca.....', '....aeeddcca....', '...aeeeddddcca..', '...aaaaaaaaaaa..'] if g
                 else ['...aaaa...', '.aaWwwwaa.', 'afWwwwwwca', '.aeedddca.', '..aaecaa..', '...aeca...', '..aedcba..', '..aaaaaa..'])
        im = dibujo(filas, p)
        cx, cy = x0 + w // 2 - im.width // 2, y0 + (h - 4) // 2 - im.height * 2 // 3
        self.obj.append((cy + im.height, im, cx, cy, 0))
        self.fuentes.append([x0 + w // 2, cy + 1, 1 if g else 0])

    # ---- ombres : toutes tombent du même côté
    def elipse(self, cx, cy, rx, ry):
        yy, xx = np.ogrid[0:self.H, 0:self.W]
        self.sombra |= ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1

    def bloque(self, x, y, w, h, largo=7):
        """Ombre d'un mur : une bande au pied et un biais vers la droite."""
        for k in range(largo):
            self.sombra[max(0, y + k):min(self.H, y + h + k), max(0, x + k):min(self.W, x + w + k)] = True

    # ---- bâtiments et objets
    def pintar(self):
        import fiesta
        self.obj = []                           # (y du pied, image, x, y, lignes du bas qui restent sous les personnages)
        self.pintar_suelo()
        self.pintar_agua()
        nudo = 0
        for y in range(self.h):
            x = 0
            while x < self.w:
                n = self.en(y, x)
                if n.startswith('tejado') and not n.startswith('tejado-bajo') and not (self.en(y - 1, x) or '').startswith('tejado'):
                    x2 = x
                    while x2 < self.w and self.en(y, x2).startswith('tejado'):
                        x2 += 1
                    s = [self.en(y + 2, k) for k in range(x, x2)]
                    self.bloque(x * T, y * T, (x2 - x) * T, 48)
                    if s[0] == 'arco':
                        self.obj.append((y * T + 48, arcos(len(s)), x * T, y * T, 99))
                    else:
                        lugar = next((z[0] for z in self.zonas if z[1] <= (x + x2) // 2 < z[1] + z[3] and z[2] <= y + 3 < z[2] + z[4]), '')
                        entero = 'escuela' if 'colegio' in lugar else 'restaurante' if 'restaurante' in lugar else None
                        for a, k in [(0, len(s))] if entero else cortar(s, random.Random(self.seed + x + y)):
                            nudo += 1
                            f = s[a:a + k]
                            tipo = 'estacion' if 'reloj' in f else entero
                            im, humo = edificio(f, self.seed % 97 + nudo, tipo, fiesta.ESTILOS if self.fiesta else ESTILOS)
                            self.obj.append((y * T + 48, im, (x + a) * T, y * T, 99))
                            if humo:
                                self.humos.append([(x + a) * T + humo[0], y * T + humo[1]])
                    x = x2
                else:
                    x += 1
        self.murallas()
        UNO = {'naranjo': naranjo, 'arbol': cipres, 'arbusto': lambda s: arbusto(s, ramp=OLIVO), 'mata': lambda s: arbusto(s), 'helecho': helecho, 'maceta': maceta,
               'girasol': girasol, 'flor-roja': ramo(rampa('9e2434 dd3f45 ff8a78 ffe08a')), 'margarita': ramo(rampa('a9a0c4 e8e0ea fffaf0 ffc93c')),
               'tocon': tocon, 'roca': roca(rampa('5b4250 8c6a62 b8917a dbb995 f3dcb8')), 'roca-gris': roca(PIEDRA[:5]), 'farola': farola, 'banco': banco,
               'buzon': buzon, 'papelera': papelera, 'cartel': cartel, 'velas': fiesta.velas, 'calabaza': fiesta.calabaza}
        if self.fiesta:
            UNO.update({'girasol': fiesta.cempasuchil, 'flor-roja': fiesta.terciopelo, 'margarita': fiesta.cempasuchil, 'mata': fiesta.mata})
        for y in range(self.h):
            for x in range(self.w):
                n, s = self.en(y, x), self.seed + y * 131 + x * 17
                X, Y = x * T, y * T
                if n == 'grande-so':
                    self.poner(grande(s), X + T, Y + T - 1)
                elif n in ('puesto', 'puesto2'):
                    # dehors, devant un restaurant ou pour le repas du dimanche : des tables ; chez Lola : un étal
                    self.poner(puesto(s, True) if self.id == 'sevilla' else mesa(s), X + 8, Y + T - 1)
                elif n == 'altar':
                    if self.en(y, x - 1) != 'altar':     # une seule ofrenda sur toute la rangée
                        self.bloque(X, Y, 64, T, 4); self.obj.append((Y + T, fiesta.altar(), X - 3, Y + T - 58, 99))
                elif n in UNO:
                    hierba = self.cesped[min(self.H - 1, Y + 8), X + 8]
                    if n in ('naranjo', 'arbol') and not hierba:
                        self.alcorque(X, Y)
                    self.poner(UNO[n](s), X + 8, Y + T - 1)
                    if n == 'farola':
                        self.luces.append([X + 8, Y + T - 1 - 26])
                elif n.startswith('valla'):
                    self.valla(x, y)
                elif n in ('hierba', 'hierba2', 'florecillas', 'guijarros'):
                    self.brizna(n, X, Y, s)
                if self.en(y, x, self.suelo) == 'puente' and self.en(y - 1, x, self.suelo) != 'puente':
                    k = y
                    while self.en(k, x, self.suelo) == 'puente':
                        k += 1
                    self.puente(X, Y, (k - y) * T)
        if self.fiesta or self.id == 'colegio':
            self.engalanar()
        return self.componer()

    def engalanar(self):
        """Pétales sur les chemins, papel picado au-dessus : du portail du collège jusqu'à la fête, on suit les fleurs."""
        import fiesta
        self.guirnaldas = lienzo(self.W, self.H)
        if self.id == 'colegio':
            rastro = self.mascara(lambda y, x: y == 20 and x >= 14 or x in (14, 15) and y == 19)
            fiesta.petalos(self.img, rastro, self.seed, .10)
            fiesta.guirnalda(self.guirnaldas, 384, 300, 479, 296, 7)
            return
        fiesta.petalos(self.img, self.mascara(lambda y, x: self.suelo[y][x] == 'camino'), self.seed, .07)
        for k, g in enumerate([(111, 26, 144, 26, 4), (223, 24, 304, 24, 9), (152, 118, 224, 113, 9), (288, 113, 360, 118, 9), (152, 196, 360, 196, 12), (365, 246, 435, 246, 7), (110, 262, 160, 280, 5)]):
            fiesta.guirnalda(self.guirnaldas, *g, k)

    def poner(self, o, x, y):
        im, px, py, bajo, r = o
        self.elipse(x + r * .45, y - 1, r * 1.05, max(2.2, r * .42))
        self.obj.append((y, im, x - px, y - py, bajo))

    def alcorque(self, X, Y):
        """Un arbre en ville pousse dans son carré de terre, bordé de pierre."""
        I = self.img
        I[Y + 5:Y + 17, X + 1:X + 15] = PIEDRA[1]; I[Y + 5:Y + 16, X + 1:X + 15] = PIEDRA[4]; I[Y + 5, X + 1:X + 15] = PIEDRA[5]
        I[Y + 7:Y + 14, X + 3:X + 13] = hx('7a5140'); I[Y + 7, X + 3:X + 13] = hx('573744')
        for dx, dy in ((4, 12), (6, 13), (10, 12), (11, 13), (5, 10)):
            I[Y + dy, X + dx] = VERDE[3]

    def brizna(self, n, X, Y, s):
        rng = random.Random(s)
        I = self.img
        hierba = self.cesped[Y + 8, X + 8]
        for _ in range(3 if n != 'guijarros' else 5):
            x, y = X + rng.randrange(3, 12), Y + rng.randrange(4, 14)
            if n == 'guijarros':
                I[y, x] = I[y, x + 1] = PIEDRA[3]; I[y - 1, x] = PIEDRA[5]; I[y + 1, x:x + 2] = hx('b08e74')
                continue
            a, b = (VERDE[2], VERDE[4]) if hierba else (VERDE[3], VERDE[4])
            for dx, dy, c in ((0, 0, a), (-1, -1, a), (-2, -2, b), (0, -1, a), (0, -2, b), (1, -1, a), (2, -2, b), (0, -3, b)):
                I[y + dy, x + dx] = c
            if n == 'florecillas':
                c = rng.choice([ROSA[2], hx('fff6e0'), hx('ffd84f')])
                I[y - 4, x] = I[y - 3, x - 1] = I[y - 3, x + 1] = I[y - 2, x] = c; I[y - 3, x] = hx('f2a51c')

    def valla(self, x, y):
        im = lienzo(18, 20); d = ImageDraw.Draw(im)
        X, Y = x * T, y * T
        for ry in (7, 13):
            d.rectangle([0, ry - 1, 17, ry + 2], fill=TINTA); d.line([0, ry, 17, ry], fill=MADERA[4]); d.line([0, ry + 1, 17, ry + 1], fill=MADERA[2])
        for px in (1, 9):
            fin = self.en(y, x - 1 if px == 1 else x + 1) is not None and not self.en(y, x - 1 if px == 1 else x + 1).startswith('valla')
            t = 1 if fin else 3
            d.rectangle([px, t, px + 6, 18], fill=TINTA); d.rectangle([px + 1, t + 1, px + 5, 17], fill=MADERA[3]); d.line([px + 1, t + 1, px + 1, 17], fill=MADERA[4]); d.rectangle([px + 5, t + 1, px + 5, 17], fill=MADERA[2])
            d.point([(px, t), (px + 6, t)], fill=(0, 0, 0, 0)); d.line([px + 2, t + 1, px + 4, t + 1], fill=hx('f3cf95'))
        if not (self.en(y, x + 1) or '').startswith('valla'):
            im = im.crop((0, 0, 16, 20))
        else:
            im = im.crop((0, 0, 17, 20))
        self.sombra[Y + 15:Y + 18, X + 2:min(self.W, X + 20)] = True
        self.obj.append((Y + 16, im, X, Y - 3, 99))

    def puente(self, X, Y, h):
        im = lienzo(24, h + 8); d = ImageDraw.Draw(im)
        d.rectangle([3, 2, 20, h + 5], fill=MADERA[2])
        for y in range(2, h + 6, 4):
            d.line([3, y, 20, y], fill=MADERA[0]); d.line([3, y + 1, 20, y + 1], fill=MADERA[4]); d.line([3, y + 2, 20, y + 2], fill=MADERA[3])
        for x in (1, 19):
            d.rectangle([x, 0, x + 3, h + 7], fill=TINTA); d.line([x + 1, 0, x + 1, h + 6], fill=PIEDRA[5]); d.line([x + 2, 0, x + 2, h + 6], fill=PIEDRA[3])
            for y in (0, h // 2, h + 2):
                d.rectangle([x - 1 + (x > 9), y, x + 3 + (x > 9), y + 5], fill=TINTA); d.rectangle([x + (x > 9), y + 1, x + 2 + (x > 9), y + 4], fill=PIEDRA[4])
        self.img[Y + 4:Y + h, X + 18:X + 25] *= (.7, .72, .82)
        self.obj.append((Y - 40, im, X - 4, Y - 4, 99))

    def murallas(self):
        roja = lambda y, x: self.en(y, x) in ('muralla', 'almena-roja')
        for y in range(self.h):
            for x in range(self.w):
                X, Y, n = x * T, y * T, self.en(y, x)
                if roja(y, x):
                    vertical = roja(y + 1, x) and not (roja(y, x - 1) and roja(y, x + 1)) and n == 'muralla'
                    im = lienzo(16, 24); d = ImageDraw.Draw(im)
                    if vertical:                # vu d'en haut : chemin de ronde entre deux rangs de créneaux
                        d.rectangle([0, 0, 15, 23], fill=ROJA[3])
                        for k in range(0, 24, 8):
                            for a in (0, 11):
                                d.rectangle([a, k, a + 4, k + 5], fill=TINTA); d.rectangle([a + 1, k, a + 3, k + 4], fill=ROJA[4]); d.line([a + 1, k, a + 3, k], fill=ROJA[5])
                        d.line([5, 0, 5, 23], fill=ROJA[2]); d.line([0, 0, 0, 23], fill=TINTA); d.line([15, 0, 15, 23], fill=TINTA)
                        im = im.crop((0, 0, 16, 16)); self.obj.append((Y + 1, im, X, Y, 99))
                    else:
                        almenas(d, 0, 0, 18, ROJA); d.rectangle([0, 6, 15, 23], fill=TINTA); sillares(d, 0, 7, 16, 16, ROJA, x * 7 + y)
                        self.obj.append((Y + 16, im, X, Y - 8, 99))
                    self.bloque(X, Y, T, T, 5)
                if n == 'almena' and self.en(y, x - 1) != 'almena':
                    k = x
                    while self.en(y, k) == 'almena':
                        k += 1
                    self.obj.append((Y + 32, torre((k - x) * T, 32), X, Y, 99)); self.bloque(X, Y, (k - x) * T, 32)

    def componer(self):
        s = self.sombra
        suave = np.asarray(Image.fromarray(s.astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(.6)), float)[..., None] / 255
        self.img = self.img * (1 - suave * np.array([.34, .38, .2]))
        suelo = Image.fromarray(np.clip(self.img, 0, 255).astype(np.uint8)).convert('RGBA')
        techo = lienzo(self.W, self.H)
        for y, im, x, yy, bajo in sorted(self.obj, key=lambda o: o[0]):
            suelo.alpha_composite(im, (max(0, x), max(0, yy)), (max(0, -x), max(0, -yy)))
            if bajo and bajo < im.height:
                a = im.crop((0, 0, im.width, im.height - bajo))
                techo.alpha_composite(a, (max(0, x), max(0, yy)), (max(0, -x), max(0, -yy)))
        if self.fiesta:
            import fiesta
            velas = [[x * T + 8, y * T + 8] for y in range(self.h) for x in range(self.w) if self.en(y, x) in ('velas', 'puesto', 'puesto2')]
            ax, ay = next((x, y) for y in range(self.h) for x in range(self.w) if self.en(y, x) == 'altar')
            altar = [ax * T + 32, ay * T - 8]
            suelo, techo = fiesta.anochecer(suelo, techo, [(x, y + 8, 58) for x, y in self.luces] + [(x, y, 34) for x, y in velas] + [(*altar, 92)] +
                                             [(x * T + 8, y * T, 66) for y in range(self.h) for x in range(self.w) if self.en(y, x).startswith('puerta')])
            self.luces += velas + [altar]
        if self.fiesta or self.id == 'colegio':
            techo.alpha_composite(self.guirnaldas)      # après la nuit : le papel picado garde ses couleurs vives
        return suelo.convert('RGB'), techo


def huella(m):
    """Empreinte des couches de la carte : le test vérifie que le décor peint correspond à la carte."""
    return hashlib.sha256(json.dumps([l['data'] for l in m['layers'] if l['type'] == 'tilelayer'], separators=(',', ':')).encode()).hexdigest()[:16]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    datos = {}
    for ruta in sorted((ROOT / 'content').glob('*/*/mapas/*.tmj')):
        p = Pintor(ruta)
        suelo, techo = p.pintar()
        suelo.save(OUT / f'{p.id}-suelo.png', optimize=True)
        techo.save(OUT / f'{p.id}-techo.png', optimize=True)
        datos[p.id] = {'huella': huella(p.m), 'luces': p.luces, 'fuentes': p.fuentes, 'humos': p.humos, 'fiesta': p.fiesta}
        print(p.id, suelo.size, [f.stat().st_size // 1024 for f in (OUT / f'{p.id}-suelo.png', OUT / f'{p.id}-techo.png')], 'Ko')
    import paisajes
    paisajes.main()
    (ROOT / 'src' / 'world' / 'decorados.ts').write_text(
        '/** Fichier généré par scripts/pintar.py : ce que le jeu anime sur chaque décor peint (en pixels). Ne pas modifier à la main. */\n'
        'export interface Decorado { huella: string; luces: number[][]; fuentes: number[][]; humos: number[][]; /** Soir de fête : lumières plus vives, pétales, pas de nuages. */ fiesta: boolean }\n'
        f'export const DECORADOS: Record<string, Decorado> = {json.dumps(datos)};\n')


if __name__ == '__main__':
    main()
