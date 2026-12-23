"""
La fête de Día de Muertos (quartier 5e « La familia ») : ofrenda, bougies, courges, papel picado, pétales, crépuscule.
Dessins originaux, d'après la tradition mexicaine ; aucun personnage ni décor de film. Utilisé par pintar.py, paisajes.py et atlas.py.
"""
import math
import random

import numpy as np
from PIL import Image, ImageDraw

from pintar import MADERA, ROSA, T, TINTA, VERDE, contorno, dibujo, follaje, hx, lienzo, planta, ramo, rampa

CEMPA = rampa('b5480f f07d12 ffb021 ffe06a')      # œillets d'Inde (cempasúchil)
TERCIO = rampa('6d1748 b3246c e2458f ff8fbd')     # crête-de-coq (terciopelo)
PAPEL = [hx(c) for c in ('ff4f97', 'ffb21f', '22c4b8', '9a5cf0', '9bd33a', 'ff6a3d')]
ESTILOS = [   # façades vives
    dict(muro='f0568f', zoc='7a2f8f', marco='ffd45a', cont='22b0a6', puerta='22b0a6'),
    dict(muro='22b3ae', zoc='f08a2a', marco='fff0c8', cont='e0407f', puerta='e0407f'),
    dict(muro='f7b52e', zoc='d8407a', marco='fff3d2', cont='3f6fd0', puerta='3f6fd0'),
    dict(muro='9763dc', zoc='f2a62a', marco='ffdf8a', cont='9ccb3c', puerta='d8407a'),
    dict(muro='f27a3c', zoc='2a8fa8', marco='fff0c8', cont='7a3fb0', puerta='7a3fb0'),
]
cempasuchil, terciopelo = ramo(CEMPA), ramo(TERCIO)


def mata(seed):
    return follaje(18, 15, VERDE, seed, r=(2, 3.2), densidad=1.3, flores=CEMPA[:3]), 9, 14, 99, 8


def calabaza(_):
    c = dict(a=hx('b5480f'), b=hx('e06a16'), c=hx('f98f25'), d=hx('ffc45c'), v=VERDE[2], V=VERDE[4])
    return planta(['......vV......', '.....vVv......', '...bbbvvbbb...', '..bcdcbccbcb..', '.bcddcbcdcbcb.', '.bcdccbcccbcb.', '.bccccbcccbca.', '.abcccbccbbca.', '..abbcabbaba..', '...aaaaaaaa...'], c)


def llama(im, x, y):
    for dx, dy, c in ((0, -2, 'fff6c8'), (0, -1, 'ffd84f'), (0, 0, 'ff9f2c')):
        im.putpixel((x + dx, y + dy), hx(c) + (255,))


def vela(im, x, base, h, col='fff1dc'):
    d = ImageDraw.Draw(im)
    d.rectangle([x - 1, base - h, x + 1, base], fill=hx(col)); d.line([x + 1, base - h, x + 1, base], fill=tuple(int(c * .78) for c in hx(col)))
    llama(im, x, base - h - 1)


def velas(seed):
    """Trois bougies au milieu de pétales."""
    im = lienzo(18, 20)
    r = random.Random(seed)
    for x, b, h in ((5, 16, 6), (12, 16, 5), (9, 18, 8)):
        vela(im, x, b, h + r.randrange(2), r.choice(['fff1dc', 'ffd9e8', 'ffe9a8']))
    for _ in range(12):
        x = r.randrange(2, 15); im.putpixel((x, r.choice((17, 18, 19))), r.choice(CEMPA) + (255,))
    return im, 9, 18, 99, 6


def cara(im, x, y, pelo, trenzas=False, gafas=False, bigote=False, barba=False):
    """Un portrait de 8 × 9 pixels : ce que les indices décrivent doit se voir d'un coup d'œil."""
    d = ImageDraw.Draw(im)
    p, piel, osc = hx(pelo), hx('f2c095'), hx('3a2230')
    d.rectangle([x + 1, y, x + 6, y + 7], fill=p); d.rectangle([x, y + 1, x + 7, y + 5], fill=p)
    d.rectangle([x + 1, y + 2, x + 6, y + 7], fill=piel)
    d.point([(x + 2, y + 4), (x + 5, y + 4)], fill=osc)
    if trenzas:
        for k in range(6):
            q = p if k % 2 else tuple(int(c * .75) for c in p)
            d.point([(x, y + 3 + k), (x + 7, y + 3 + k)], fill=q)
        d.point([(x, y + 9), (x + 7, y + 9)], fill=ROSA[1])
    if gafas:
        for k in (1, 5):                       # deux verres clairs, un pont : des lunettes, pas un masque
            d.rectangle([x + k, y + 4, x + k + 1, y + 5], fill=hx('bfeaf5')); d.line([x + k, y + 3, x + k + 1, y + 3], fill=osc)
        d.point([(x + 2, y + 4), (x + 5, y + 4), (x + 3, y + 4), (x + 4, y + 4), (x, y + 4), (x + 7, y + 4)], fill=osc)
    if barba:
        d.rectangle([x + 1, y + 6, x + 6, y + 8], fill=p); d.line([x + 3, y + 6, x + 4, y + 6], fill=hx('b8544a'))
    if bigote:
        d.line([x + 2, y + 5, x + 5, y + 5], fill=p); d.point([(x + 1, y + 6), (x + 6, y + 6)], fill=p)


def retrato(**rasgos):
    """Une photo dans son cadre doré : l'objet à retrouver sur l'ofrenda (une tuile)."""
    im = Image.new('RGBA', (T, T), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([1, 0, 14, 15], fill=TINTA); d.rectangle([2, 1, 13, 14], fill=hx('e8a52c')); d.line([2, 1, 13, 1], fill=hx('ffe08a')); d.line([2, 1, 2, 14], fill=hx('ffe08a'))
    d.rectangle([3, 2, 12, 13], fill=hx('8fd0c8'))
    d.rectangle([4, 12, 11, 13], fill=hx('7a4fb0'))
    cara(im, 4, 3, **rasgos)
    return im


RETRATOS = {   # chaque photo cherchée a un leurre qui n'en diffère que par un trait
    'retrato-trenzas': dict(pelo='f4f0f4', trenzas=True), 'retrato-gafas': dict(pelo='f4f0f4', gafas=True),
    'retrato-bigote': dict(pelo='2f2436', bigote=True), 'retrato-barba': dict(pelo='2f2436', barba=True),
}


def calavera(im, x, y, flor):
    """Un petit crâne en sucre."""
    im.alpha_composite(contorno(dibujo(['.........', '..wwwww..', '.wwwfwww.', '.wkkwkkw.', '.wkkwkkw.', '.wwwkwws.', '..wsws...', '.........'], dict(w=hx('fffaf0'), s=hx('d8c8dc'), k=TINTA, f=flor))), (x, y))


def flores_arco(im, puntos, seed):
    r = random.Random(seed)
    d = ImageDraw.Draw(im)
    for x, y in puntos:
        c = TERCIO if r.random() < .16 else CEMPA
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=c[0]); d.ellipse([x - 2, y - 2, x + 1, y + 1], fill=c[1]); d.rectangle([x - 1, y - 1, x, y], fill=c[2]); d.point((x - 1, y - 1), fill=c[3])


def picado(d, x, y, w, h, col):
    """Un fanion de papel découpé."""
    osc = tuple(int(c * .72) for c in col)
    d.rectangle([x, y, x + w - 1, y + h - 2], fill=col); d.line([x, y, x + w - 1, y], fill=tuple(min(255, c + 40) for c in col))
    for k in range(w):
        if k % 2 == 0:
            d.point((x + k, y + h - 1), fill=col)
    cx = x + w // 2
    d.point([(cx - 2, y + 2), (cx + 1, y + 2), (cx - 1, y + 4), (cx, y + 4), (cx - 3, y + 4), (cx + 2, y + 4)], fill=osc)


def altar():
    """L'ofrenda : trois marches, l'arche de fleurs, des bougies, du pain, des crânes en sucre et des photos. 64 × 56 pixels."""
    im = lienzo(70, 58)
    d = ImageDraw.Draw(im)
    flores_arco(im, [(35 + 24 * math.cos(a), 27 - 23 * math.sin(a)) for a in np.linspace(0, math.pi, 25)] + [(x, y) for x in (11, 59) for y in range(30, 44, 3)], 3)
    for x, y, w, h, c in ((21, 22, 28, 12, '9a4fd8'), (12, 32, 46, 12, 'e2458f'), (3, 42, 64, 15, '7a35b0')):
        c = hx(c)
        d.rectangle([x - 1, y - 1, x + w, y + h], fill=TINTA); d.rectangle([x, y, x + w - 1, y + 2], fill=hx('fff1dc')); d.rectangle([x, y + 3, x + w - 1, y + h - 1], fill=c)
        d.line([x, y + h - 1, x + w - 1, y + h - 1], fill=tuple(int(q * .7) for q in c))
        for k, px in enumerate(range(x + 1, x + w - 6, 8)):
            picado(d, px, y + 3, 7, 7, PAPEL[(k + y) % 6])
    # croix de lumière : photo du haut, bougies, offrandes
    r = retrato(pelo='c9c2d0', bigote=True)
    im.alpha_composite(r, (27, 7))
    for x, b, h in ((23, 22, 6), (45, 22, 6), (15, 32, 7), (54, 32, 7), (6, 42, 8), (63, 42, 8), (19, 42, 4), (50, 42, 4)):
        vela(im, x, b, h)
    calavera(im, 30, 26, ROSA[1]); calavera(im, 20, 26, PAPEL[2]); calavera(im, 40, 26, PAPEL[1])
    for x in (24, 38):                                   # pain rond, croisillons de sucre
        d.ellipse([x, 36, x + 9, 43], fill=MADERA[1]); d.ellipse([x, 35, x + 8, 41], fill=hx('d98a45')); d.line([x + 2, 38, x + 6, 38], fill=hx('ffe3b0')); d.line([x + 4, 36, x + 4, 40], fill=hx('ffe3b0'))
    flores_arco(im, [(10, 41), (14, 42), (35, 41), (56, 42), (60, 41)] + [(x, 56) for x in range(4, 68, 5)], 8)
    return im


def guirnalda(im, x0, y0, x1, y1, caida, seed=0):
    """Papel picado tendu entre deux points ; la corde pend au milieu."""
    d = ImageDraw.Draw(im)
    y = lambda x: y0 + (y1 - y0) * (x - x0) / (x1 - x0) + caida * 4 * ((x - x0) / (x1 - x0)) * (1 - (x - x0) / (x1 - x0))
    for x in range(x0, x1 + 1):
        d.point((x, round(y(x))), fill=TINTA)
    for k, x in enumerate(range(x0 + 3, x1 - 8, 11)):
        picado(d, x, round(y(x + 4)) + 1, 9, 9, PAPEL[(k + seed) % 6])


def petalos(img, mascara, seed, dens):
    """Pétales semés sur un chemin."""
    r = random.Random(seed)
    ys, xs = np.nonzero(mascara)
    for _ in range(int(len(ys) * dens)):
        k = r.randrange(len(ys)); y, x = ys[k], xs[k]
        if 0 < x < mascara.shape[1] - 1 and mascara[y, x + 1]:
            c = r.choice([1, 1, 2, 2, 3])
            img[y, x], img[y, x + 1] = CEMPA[c], CEMPA[c - 1]


def anochecer(suelo, techo, luces):
    """Crépuscule violet ; chaque lumière (x, y, rayon) rend ses couleurs au décor et le réchauffe. Les vitres s'allument."""
    W, H = suelo.size
    yy, xx = np.mgrid[0:H, 0:W]
    luz = np.zeros((H, W))
    for x, y, r in luces:
        luz = np.maximum(luz, np.clip(1 - np.hypot(xx - x, (yy - y) * 1.15) / r, 0, 1))
    luz = (np.floor(luz * 6) / 6)[..., None]             # paliers : la lumière reste en pixels francs
    out = []
    for im in (suelo.convert('RGBA'), techo):
        a = np.array(im).astype(float)
        rgb = a[..., :3]
        vidrio = np.zeros((H, W), bool)
        for c in ('3d5f86', '8fc6dc', 'e6fbff'):
            vidrio |= (rgb == hx(c)).all(-1) & (a[..., 3] > 0)
        verde = ((rgb[..., 1] > rgb[..., 0] * 1.08) & (rgb[..., 1] > rgb[..., 2] * 1.15))[..., None]      # l'herbe bleuit au lieu de griser
        noche = np.where(verde, rgb * np.array([.40, .64, .95]) + np.array([14, 8, 34]), rgb * np.array([.76, .63, .86]) + np.array([14, 2, 26]))
        dia = rgb * np.array([1.08, .97, .84]) + np.array([14, 6, 0])
        a[..., :3] = np.clip(noche * (1 - luz) + dia * luz, 0, 255)
        a[vidrio, :3] = hx('ffcf6e')
        out.append(Image.fromarray(a.astype(np.uint8)))
    return out
