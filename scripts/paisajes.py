"""
Paysages en pixels : l'écran d'accueil (le village la nuit) et le fond des combats de chaque lieu (au couchant).
Même palette et mêmes pinceaux que les cartes. Appelé par scripts/pintar.py.
"""
import random

import numpy as np
from PIL import Image, ImageDraw

import fiesta
from pintar import (AGUA, CIPRES, MADERA, OLIVO, OUT, PIEDRA, ROJA, TEJA, TINTA, VERDE, arbusto, cipres, edificio, farola, follaje, grande, hx, lienzo, naranjo,
                    rampa, ruido)

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16


def cielo(w, h, colores):
    """Dégradé tramé (motif de Bayer) : peu de couleurs, aucune bande lisse."""
    c = np.array([hx(k) for k in colores.split()])
    yy, xx = np.mgrid[0:h, 0:w]
    t = yy / h * (len(c) - 1) + BAYER[yy % 4, xx % 4] * .8
    return Image.fromarray(c[np.clip(t.astype(int), 0, len(c) - 1)].astype(np.uint8)).convert('RGBA')


def nube(d, x, y, w, luz, sombra, seed):
    r = random.Random(seed)
    for k in range(0, w, 5):
        a = r.randrange(2, 5) + (3 if w * .25 < k < w * .7 else 0)
        d.ellipse([x + k, y - a, x + k + 9, y + 3], fill=luz)
    d.rectangle([x - 2, y + 1, x + w + 7, y + 3], fill=sombra)


def monte(im, base, amp, paso, color, seed, luz=None):
    w = im.width
    n = ruido(w, 1, paso, seed)[0] * amp + ruido(w, 1, paso / 5, seed + 1)[0] * amp * .2
    d = ImageDraw.Draw(im)
    for x in range(w):
        y = int(base - n[x])
        d.line([x, y, x, im.height], fill=color)
        if luz:
            d.line([x, y, x, y + 1], fill=luz)


def casita(d, x, base, w, h, seed, luz=False):
    r = random.Random(seed)
    m = hx(r.choice(['fbeedd', 'f6dcb4', 'f2c49e', 'f5e6da']))
    s = tuple(int(c * .8) for c in m)
    d.rectangle([x, base - h, x + w - 1, base], fill=m); d.rectangle([x + w - 3, base - h, x + w - 1, base], fill=s)
    for k in range(4):
        d.line([x - 1 + k // 2, base - h - k, x + w - k // 2, base - h - k], fill=TEJA[(2, 3, 4, 5)[k]])
    d.line([x, base - h + 1, x + w - 1, base - h + 1], fill=s)
    for a in range(x + 2, x + w - 4, 5):
        for b in range(base - h + 4, base - 3, 6):
            d.rectangle([a, b, a + 1, b + 2], fill=hx('ffe08a') if luz or r.random() < .35 else hx('5b6f95'))


def pueblo(im, base, seed, x0=0, x1=None, alto=(8, 17), luz=False):
    r = random.Random(seed)
    d = ImageDraw.Draw(im)
    x = x0
    while x < (x1 or im.width):
        w = r.randrange(9, 19)
        casita(d, x, base, w, r.randrange(*alto), r.random(), luz)
        x += w + r.choice((0, 0, 1, -2))


def teñir(im, col):
    a = np.array(im).astype(float)
    a[..., :3] *= np.array(col)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def suelo(im, y0, tipo, seed):
    """Le terrain du combat, vu de face : bandes qui s'élargissent vers nous."""
    w, h = im.width, im.height - y0
    cols = {'hierba': rampa('5f9345 78a94c 8fbd58 a5cd66'), 'piedra': rampa('c49d7c d6b592 e4c9a6 eed8b8')}[tipo]
    yy, xx = np.mgrid[0:h, 0:w]
    n = ruido(w * 1, h, 5, seed) * .5 + ruido(w, h, 16, seed + 1) * .5
    t = 1.0 + yy / h * 1.3 + (n - .5) * 2 + (BAYER[yy % 4, xx % 4] - .5) * .5
    a = np.array(cols)[np.clip(t.astype(int), 0, 3)]
    if tipo == 'piedra':
        fila = (np.sqrt(yy / h) * 6)
        a[(np.diff(fila.astype(int), axis=0, prepend=-1) != 0)] = hx('c49d7c')
        # joints des dalles, qui fuient vers l'horizon
        losa = np.floor((xx - w / 2) / (10 + yy * .9) + (fila.astype(int) % 2) * .5)
        a[np.diff(losa, axis=1, prepend=losa[:, :1]) != 0] = hx('c49d7c')
    im.paste(Image.fromarray(a.astype(np.uint8)), (0, y0))
    r = random.Random(seed)
    for _ in range(w // 3):
        x, y = r.randrange(1, w - 2), y0 + r.randrange(3, h - 1)
        c = (VERDE[4] if tipo == 'hierba' else PIEDRA[4]) + (255,)
        im.putpixel((x, y), c); im.putpixel((x + 1, y - 1), c)
    ImageDraw.Draw(im).line([0, y0, w, y0], fill=cols[0])


def combate(lugar):
    if lugar == 'pueblo':
        return combate_fiesta()
    W, H, Y = 240, 68, 34
    im = cielo(W, H, '7a5aa8 b0689f e8827f f7a869 fdcf86 ffe6ad')
    d = ImageDraw.Draw(im)
    d.ellipse([112, 14, 128, 30], fill=hx('fff3c9')); d.ellipse([114, 16, 126, 28], fill=hx('fffbe8'))
    for k, (x, y, w) in enumerate([(8, 10, 34), (76, 7, 22), (150, 12, 40), (208, 6, 24)]):
        nube(d, x, y, w, hx('ffc9a0'), hx('e58f8e'), k)
    if lugar == 'granada':
        monte(im, 30, 22, 34, hx('9a7fb8'), 4, hx('fbeef0')); monte(im, 34, 14, 26, hx('8a6a9c'), 8)
        r = ROJA                                      # le palais rouge sur sa colline
        d.polygon([(120, 34), (142, 22), (222, 22), (240, 34)], fill=hx('5b7d55'))
        for x, w, h in ((140, 14, 13), (154, 26, 8), (180, 12, 17), (192, 18, 9), (210, 13, 12)):
            d.rectangle([x, 24 - h, x + w - 1, 25], fill=r[3]); d.rectangle([x + w - 3, 24 - h, x + w - 1, 25], fill=r[2])
            for k in range(x, x + w, 4):
                d.rectangle([k, 22 - h, k + 1, 24 - h], fill=r[4])
            for k in range(x + 3, x + w - 3, 5):
                d.rectangle([k, 27 - h, k + 1, 29 - h], fill=r[0])
        pueblo(im, Y, 5, 0, 118, (6, 12))
    else:
        monte(im, 34, 12, 40, hx('b07aa0'), 3); monte(im, 35, 7, 22, hx('96688f'), 6)
        if lugar == 'colegio':
            pueblo(im, Y, 21, 0, 80, (6, 11)); pueblo(im, Y, 22, 176, 240, (6, 11))
            d.rectangle([80, 16, 175, Y], fill=hx('c9745a')); d.rectangle([172, 16, 175, Y], fill=hx('a55a4c'))
            for k in range(4):
                d.line([78 + k, 16 - k, 177 - k, 16 - k], fill=TEJA[(2, 3, 4, 5)[k]])
            for x in range(85, 172, 9):
                for y in (19, 27):
                    d.rectangle([x, y, x + 3, y + 4], fill=hx('fbeed8')); d.rectangle([x + 1, y + 1, x + 2, y + 3], fill=hx('5b86a8'))
        else:
            pueblo(im, Y, {'sevilla': 31, 'cordoba': 12, 'pueblo': 44}[lugar], 0, None, (7, 16))
        if lugar == 'sevilla':                        # une tour ronde au bord du fleuve
            d.rectangle([176, 8, 195, Y], fill=hx('e2c79c')); d.rectangle([190, 8, 195, Y], fill=hx('b9987c')); d.rectangle([181, 1, 190, 8], fill=hx('e2c79c')); d.rectangle([188, 1, 190, 8], fill=hx('b9987c'))
            for x in range(175, 196, 4):
                d.rectangle([x, 5, x + 1, 8], fill=hx('f3e0b6'))
            for x in (181, 187):
                d.rectangle([x, 14, x + 1, 18], fill=TINTA)
        if lugar == 'cordoba':                        # les arches du vieux pont
            d.rectangle([0, 27, 110, Y], fill=hx('d9b68c')); d.line([0, 27, 110, 27], fill=hx('f3dcb8'))
            for x in range(4, 106, 13):
                d.ellipse([x, 29, x + 8, 39], fill=hx('7c5478'))
    if lugar in ('sevilla', 'cordoba'):
        a = np.array(AGUA)[np.clip(np.mgrid[0:5, 0:W][0] // 2 + 1, 0, 3)].astype(np.uint8)
        im.paste(Image.fromarray(a), (0, Y - 3))
        r = random.Random(2)
        for _ in range(40):
            x = r.randrange(W - 6); d.line([x, Y - 3 + r.randrange(5), x + r.randrange(2, 6), Y - 3 + r.randrange(5)][:2] + [x + 3, Y - 2 + r.randrange(3)][:2], fill=hx('ffd9a0'))
        Y += 2
    suelo(im, Y, 'hierba' if lugar in ('pueblo', 'granada') else 'piedra', 7)
    r = random.Random(len(lugar) + 5)
    x = 2
    while x < W - 22:                                 # quelques buissons entre le décor et le terrain
        w = r.randrange(11, 19)
        im.alpha_composite(arbusto(x, ramp=r.choice((VERDE, OLIVO)), w=w, h=w * 6 // 10)[0], (x, Y + 1 - w * 6 // 10))
        x += w + r.choice((-3, -2, 9, 26, 34))
    im.convert('RGB').quantize(128, dither=Image.Dither.NONE).save(OUT / f'combate-{lugar}.png', optimize=True)


def combate_fiesta():
    """Le quartier de la famille, un soir de Día de Muertos : maisons vives, bougies, œillets, papel picado."""
    W, H, Y = 240, 68, 34
    im = cielo(W, H, '2a1552 43206f 6d2f86 a8417f e0645f ffa04f')
    d = ImageDraw.Draw(im)
    r = random.Random(4)
    for _ in range(26):
        d.point((r.randrange(W), r.randrange(14)), fill=hx('ffe9c8'))
    d.ellipse([108, 6, 124, 22], fill=hx('ffe9b8'))
    monte(im, 34, 12, 40, hx('5a2a7a'), 3)
    x = 0
    while x < W:                                      # maisons de toutes les couleurs, vitres allumées
        w, h = r.randrange(12, 21), r.randrange(10, 18)
        e = r.choice(fiesta.ESTILOS); m = tuple(int(c * k) for c, k in zip(hx(e['muro']), (.82, .68, .9)))
        d.rectangle([x, Y - h, x + w - 1, Y], fill=m); d.rectangle([x + w - 3, Y - h, x + w - 1, Y], fill=tuple(int(c * .75) for c in m))
        d.rectangle([x - 1, Y - h - 2, x + w, Y - h], fill=TEJA[1]); d.line([x - 1, Y - h - 2, x + w, Y - h - 2], fill=TEJA[3])
        for a in range(x + 2, x + w - 4, 5):
            for b in range(Y - h + 4, Y - 4, 6):
                d.rectangle([a, b, a + 1, b + 2], fill=hx('ffd66e'))
        x += w
    suelo(im, Y, 'piedra', 7)
    a = np.array(im).astype(float); a[Y:, :, :3] = a[Y:, :, :3] * np.array([.80, .60, .82]) + np.array([14, 0, 26])
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    fiesta.flores_arco(im, [(x + r.randrange(-1, 2), Y + r.randrange(0, 4)) for x in range(3, W, 5)], 5)
    for x in range(10, W, 23):
        fiesta.vela(im, x, Y + 5, 5 + x % 3)
    for _ in range(150):                              # pétales
        x, y = r.randrange(W - 1), r.randrange(Y + 7, H); c = r.choice(fiesta.CEMPA[1:]); d.line([x, y, x + 1, y], fill=c)
    fiesta.guirnalda(im, 0, 3, 120, 3, 5, 0); fiesta.guirnalda(im, 120, 3, 239, 3, 5, 2)
    im.convert('RGB').quantize(160, dither=Image.Dither.NONE).save(OUT / 'combate-pueblo.png', optimize=True)


def noche(im):
    """De jour à nuit : tout bleuit, et les vitres s'allument."""
    a = np.array(im).astype(int)
    vidrio = np.zeros(a.shape[:2], bool)
    for c in ('3d5f86', '8fc6dc', 'e6fbff'):
        vidrio |= (a[..., :3] == hx(c)).all(-1)
    out = a[..., :3] * np.array([.40, .36, .62]) + np.array([14, 6, 26])
    luz = np.zeros(vidrio.shape)
    luz[vidrio] = 1
    halo = np.asarray(Image.fromarray((luz * 255).astype(np.uint8)).resize((im.width // 4, im.height // 4), Image.BOX).resize(im.size, Image.BICUBIC), float) / 255
    out += halo[..., None] * np.array([70, 40, 0])
    out[vidrio] = hx('ffd27a')
    a[..., :3] = np.clip(out, 0, 255)
    return Image.fromarray(a.astype(np.uint8))


def portada():
    """L'accueil : le village endormi sous les étoiles, les vitres allumées."""
    W, H = 480, 270
    im = cielo(W, H, '140b26 1a0f2b 21133a 2c1a4d 3f2666 5c3580 854690 b55b8c')
    d = ImageDraw.Draw(im)
    r = random.Random(12)
    for _ in range(190):
        x, y = r.randrange(W), int(r.random() ** 1.5 * 170)
        d.point((x, y), fill=r.choice([hx('6d5a9c'), hx('a99bd0'), hx('fff1dc')]))
        if r.random() < .06:
            d.line([x - 1, y, x + 1, y], fill=hx('fff1dc')); d.line([x, y - 1, x, y + 1], fill=hx('fff1dc'))
    for y in range(26, 63):                            # croissant de lune
        for x in range(388, 425):
            if (x - 406) ** 2 + (y - 44) ** 2 <= 324 and (x - 415) ** 2 + (y - 39) ** 2 > 290:
                d.point((x, y), fill=hx('ffe9b8'))
    monte(im, 200, 46, 90, hx('3a2560'), 5); monte(im, 212, 34, 60, hx('2f1f52'), 9)
    lej = lienzo(W, H)
    pueblo(lej, 214, 8, 0, None, (10, 26))
    a = np.array(lej).astype(int); encendida = (a[..., :3] == hx('ffe08a')).all(-1)
    a[..., :3] = a[..., :3] * np.array([.36, .31, .56]) + np.array([12, 5, 26]); a[encendida, :3] = hx('ffc968')
    im.alpha_composite(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)))
    calle = lienzo(W, H)
    x, k = -20, 0
    while x < W:
        n = r.choice((4, 5, 5, 6))
        f = [r.choice(['ventana', 'pared']) for _ in range(n)]; f[n // 2] = 'puerta'
        e = edificio(['ventana', *f[1:-1], 'ventana'], 60 + k)[0]
        y = 196 - (k * 5 % 9)
        calle.alpha_composite(e, (max(0, x), y), (max(0, -x), 0)) if x < W else None
        ImageDraw.Draw(calle).rectangle([max(0, x), y + 48, x + e.width - 1, H], fill=hx('d3b591'))
        x += e.width; k += 1
    dc = ImageDraw.Draw(calle)
    dc.rectangle([0, 244, W, H], fill=hx('e2c9a7'))
    for yy in range(246, H, 6):
        for xx in range(-4 + yy % 5, W, 9):
            dc.rectangle([xx, yy, xx + 7, yy + 4], fill=hx(r.choice(['e6cfae', 'ead6b8', 'd9bd98'])))
    for x, o in ((46, naranjo(1)), (150, naranjo(2)), (258, cipres(3)), (344, naranjo(5)), (430, grande(4))):
        calle.alpha_composite(o[0], (x - o[1], 252 - o[2]))
    faros = (100, 300, 392)
    for x in faros:
        o = farola(0); calle.alpha_composite(o[0], (x - o[1], 254 - o[2]))
    im.alpha_composite(noche(calle))
    a = np.array(im).astype(float)
    yy, xx = np.mgrid[0:H, 0:W]
    for x in faros:                                   # halo des réverbères, en paliers
        dist = np.hypot(xx - x, (yy - 229) * 1.05)
        a[..., :3] += np.floor(np.clip(1 - dist / 34, 0, 1) * 5)[..., None] / 5 * np.array([92, 58, 10])
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for x in faros:
        d.rectangle([x - 1, 226, x + 1, 230], fill=hx('fff3c4'))
    im.convert('RGB').quantize(200, dither=Image.Dither.NONE).save(OUT / 'portada.png', optimize=True)


def main():
    for lugar in ('sevilla', 'cordoba', 'granada', 'pueblo', 'colegio'):
        combate(lugar)
    portada()
