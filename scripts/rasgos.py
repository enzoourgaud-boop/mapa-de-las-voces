"""
Traits physiques posés sur les personnages du pack urbain de Kenney, pour la séquence « La familia » :
couleur des cheveux, lunettes, barbe, moustache, casquette, tresses. Chaque trait doit se voir sur la carte,
puisque l'élève retrouve les membres de la famille d'après leur description en espagnol.
"""
from PIL import Image

OJO = (101, 65, 64)
PIEL = {(241, 176, 137), (255, 201, 153), (226, 151, 121), (255, 200, 161)}
MONTURA, CRISTAL = (40, 34, 48), (200, 228, 246)

# couleurs des cheveux des personnages de base : contour (o), sombre (d), clair (l)
BASE_PELO = {
    0: {(197, 118, 82): 'd', (220, 134, 82): 'l'},
    1: {(197, 118, 82): 'd', (220, 134, 82): 'l'},
    2: {(92, 98, 120): 'o', (122, 119, 164): 'd', (160, 156, 202): 'l'},
    5: {(55, 55, 51): 'o', (80, 80, 74): 'd', (96, 96, 90): 'l', (255, 113, 67): 'l'},
}
PELO = {
    'castano': {'o': (88, 52, 32), 'd': (118, 70, 40), 'l': (152, 96, 56)},
    'negro': {'o': (30, 26, 30), 'd': (48, 42, 46), 'l': (74, 66, 70)},
    'rubio': {'o': (170, 120, 40), 'd': (222, 176, 70), 'l': (248, 216, 118)},
    'pelirrojo': {'o': (141, 82, 67), 'd': (197, 92, 52), 'l': (226, 112, 60)},
    'gris': {'o': (92, 92, 104), 'd': (140, 140, 152), 'l': (180, 180, 192)},
    'blanco': {'o': (150, 150, 162), 'd': (212, 212, 220), 'l': (244, 244, 250)},
}
GORRA = {'d': (36, 70, 150), 'l': (62, 110, 210)}
LAZO = (230, 60, 80)


def rasgos(frames, base, dirs, pelo=None, gafas=False, barba=False, bigote=False, gorra=False, trenzas=False):
    """frames : 8 images (4 directions × 2), dans l'ordre de dirs × (immobile, pas)."""
    out = []
    for k, im in enumerate(frames):
        out.append(_una(im.copy(), base, dirs[k // 2], pelo, gafas, barba, bigote, gorra, trenzas))
    return out


def _una(im, base, d, pelo, gafas, barba, bigote, gorra, trenzas):
    px = im.load()
    roles = {}
    for y in range(11):
        for x in range(16):
            r = BASE_PELO.get(base, {}).get(px[x, y][:3])
            if r:
                roles[(x, y)] = r
    col = PELO[pelo] if pelo else None
    for (x, y), r in roles.items():
        if gorra and r != 'o' and y <= 5:
            px[x, y] = GORRA['d' if y == 5 or r == 'd' else 'l'] + (255,)
        elif col:
            px[x, y] = col[r] + (255,)
    oscuro = (col or PELO['castano'])['d'] + (255,)
    ojos = [(x, y) for y in range(4, 10) for x in range(2, 14) if px[x, y][:3] == OJO]
    if ojos:
        y0 = min(y for _, y in ojos)
        xs = sorted(x for x, y in ojos if y == y0)
        piel = lambda x, y: 0 <= x < 16 and px[x, y][:3] in PIEL
        if base == 2 and not barba:
            # le grand-père du pack a déjà une barbe : on la rase, seule la moustache reste possible
            for (x, y), r in roles.items():
                if y >= y0 + 2:
                    px[x, y] = (255, 201, 153, 255)
        if barba:
            for y in (y0 + 1, y0 + 2, y0 + 3):
                for x in range(16):
                    # la ligne des yeux + 1 : seulement les côtés du visage (favoris)
                    if piel(x, y) and (y > y0 + 1 or x < xs[0] - 1 or x > xs[-1] + 1):
                        px[x, y] = oscuro
        if bigote:
            if len(xs) >= 2:
                cols = range(xs[0] + 1, xs[-1])
            else:
                cols = (xs[0] - 1, xs[0]) if d == 'izquierda' else (xs[0], xs[0] + 1)
            for x in cols:
                if piel(x, y0 + 2) or barba:
                    px[x, y0 + 2] = (col or PELO['negro'])['o'] + (255,)
        if gafas:
            for x in xs:
                px[x, y0] = CRISTAL + (255,)
                for nx in (x - 1, x + 1):
                    if 0 <= nx < 16 and px[nx, y0][3] and px[nx, y0][:3] != CRISTAL:
                        px[nx, y0] = MONTURA + (255,)
    if trenzas and d in ('abajo', 'arriba'):
        c = col or PELO['castano']
        # deux tresses collées au contour de la tête, nouées d'un ruban rouge
        for x, bord in ((2, 1), (13, 14)):
            for y in range(7, 12):
                px[x, y] = (c['l'] if y % 2 else c['d']) + (255,)
                px[bord, y] = c['o'] + (255,)
            px[x, 12] = px[bord, 12] = LAZO + (255,)
    return im


def perro(frames):
    """Toby, le chien de la famille : Totopo en marron, avec ses yeux et sa langue."""
    out = []
    for im in frames:
        im = im.copy()
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = px[x, y]
                if not a or (r, g, b) in ((255, 190, 70), (236, 120, 140), (255, 248, 236), (30, 26, 38), (46, 39, 56)):
                    continue
                v = (r + g + b) / 3
                px[x, y] = (min(255, int(v * 1.35 + 20)), int(v * 0.95), int(v * 0.6), a)
        out.append(im)
    return out
