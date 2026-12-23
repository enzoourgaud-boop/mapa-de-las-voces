"""
Planches de graphismes du jeu, assemblées à partir de deux packs libres de droits (CC0) de Kenney
(www.kenney.nl) : « Tiny Town » et « RPG Urban Pack », plus quelques dessins faits pour le jeu (scripts/dibujar.py) :
Totopo, le Silencio, le panier, le plan, le pont, la gare, les arcs.

Les packs ne sont pas dans le dépôt : télécharge-les (gratuits) et décompresse-les, puis lance
    python3 scripts/atlas.py <dossier tiny-town> <dossier rpg-urban-pack> [<dossier Ninja Adventure/Backgrounds/Tilesets>]
Avec le 3e dossier (pack « Ninja Adventure », CC0, pixel-boy.itch.io), sols, maisons, arbres et eau en viennent.
Produit public/graficos/teselas.png, public/graficos/personajes.png et src/world/graficos.ts.
"""
import colorsys
import sys
from pathlib import Path
from PIL import Image

import criaturas
import dibujar
import fiesta
from rasgos import perro, rasgos

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'graficos'
T = 16


def load(folder):
    return Image.open(Path(folder) / 'Tilemap' / 'tilemap_packed.png').convert('RGBA')


def cell(sheet, c, r):
    return sheet.crop((c * T, r * T, c * T + T, r * T + T))


def recolor(im, fn):
    """Applique fn(h, s, v) -> (h, s, v) à chaque pixel non transparent."""
    im = im.copy()
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            h, s, v = fn(h, s, v)
            r, g, b = colorsys.hsv_to_rgb(h % 1, max(0, min(1, s)), max(0, min(1, v)))
            px[x, y] = (round(r * 255), round(g * 255), round(b * 255), a)
    return im


def blanqueo(h, s, v):
    """Murs gris-bleu → chaux blanche et chaude (Andalousie) ; les contours sombres restent sombres."""
    if v > 0.45 and s < 0.35:
        return 0.1, 0.08, min(1, v * 1.25 + 0.05)
    return h, s, v


def rojo(h, s, v):
    """Pierre grise → pierre rouge (le palais sur la colline)."""
    if s < 0.3 and v > 0.3:
        return 0.02, 0.45, v * 0.95
    return h, s, v


def ropa(cambios):
    """Change seulement les couleurs choisies (vêtements, cheveux), pas la peau ni les contours.
    cambios : liste de (teinte min, teinte max, saturation min, valeur min, nouvelle teinte)."""
    def f(h, s, v):
        for h0, h1, smin, vmin, nh in cambios:
            if h0 <= h <= h1 and s >= smin and v >= vmin:
                return nh, s, v
        return h, s, v
    return f


def reloj(pared, dibujo):
    """L'horloge de la gare, posée sur un mur blanchi."""
    out = pared.copy()
    clock = dibujo.crop((3, 0, 13, 8))
    out.paste(clock, (3, 2), clock)
    return out


# Palette unique du jeu (DA unifiée) : les couleurs de l'interface (nuit violette, cempasúchil, turquoise, rose, jaune)
# et des rampes dont les ombres tirent vers le violet de la nuit et les lumières vers le papier chaud.
PALETA = [
    # nuit (contours, ombres profondes) et papier
    '1a0f2b', '28173f', '3d2560', '553782', 'fff1dc',
    # neutres chauds (chaux, dallage, pierre claire) → violets gris
    'f3e6d3', 'e3d3bd', 'cbbba6', 'ab9d92', '8a7d80', '6a5878', '4a3d5c',
    # gris froids (rue, pierre, métal)
    'd2d0dc', 'b3b0c4', '918ca8', '6f6a88', '524d6b',
    # verts (herbe, arbres)
    'c8e07a', '9ccc5e', '6fae4f', '4a8a45', '2f6642', '1f4638',
    # bois et terres
    'f0c08a', 'dc9a62', 'b8734a', '8a5038', '5e3530',
    # rouges (tuiles des toits, vêtements)
    'ff8a70', 'f0564f', 'c43d4a', '8c2a42', '5c1f3a',
    # cempasúchil, jaunes
    'fff08a', 'ffd23f', 'ff9f1c', 'd97a12', '9c520c',
    # roses
    'ffb3cf', 'ff6fa6', 'ff3d8b', 'b8286a',
    # eau et bleus
    'bfeeff', '8fd6f0', '5aaee0', '3d80c4', '2d5a9a', '233a6b',
    # turquoise
    '7ee8df', '22d1c6', '15948c', '0e5e5e',
    # violets
    'd8c4ff', 'b394ff', '9b6cff', '7048c0',
    # peaux
    'ffe0c4', 'f5c39c', 'dca27a', 'b87a58', '8a553c', '5e3a2c',
    # cheveux blonds
    'f7dc8c', 'e0b85a',
    # gardées telles quelles : elles portent une information (indices des personnages, eau, herbe)
    'f4f4fa', 'd4d4dc', '96969f', '5e5e68',   # cheveux blancs et gris (Rosa ≠ Mercedes)
    '3e6ed2',                                 # la casquette bleue de Pablo
    '5fb8dc', 'a09cca', '7a77a4',             # eau, brume du Silencio
    '42a379', '84c669', 'd6d4aa',             # verts des vêtements et de l'herbe
    'dc8652', 'e2703c', 'c34b35',             # peaux foncées, roux
]


def _lab(c):
    """sRGB → CIELAB : la couleur la plus proche « à l'œil », pas en chiffres bruts."""
    def lin(u):
        u /= 255
        return u / 12.92 if u <= 0.04045 else ((u + 0.055) / 1.055) ** 2.4
    r, g, b = map(lin, c)
    x, y, z = (r * .4124 + g * .3576 + b * .1805) / .95047, r * .2126 + g * .7152 + b * .0722, (r * .0193 + g * .1192 + b * .9505) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))


_PAL = [(tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))) for h in PALETA]
_PAL_LAB = [_lab(c) for c in _PAL]
_cache = {}


def paletizar(im):
    """Chaque pixel prend la couleur de la palette la plus proche ; la transparence ne change pas."""
    im = im.copy()
    d = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = d[x, y]
            if not a:
                continue
            if (r, g, b) not in _cache:
                L = _lab((r, g, b))
                _cache[r, g, b] = _PAL[min(range(len(_PAL)), key=lambda i: sum((p - q) ** 2 for p, q in zip(L, _PAL_LAB[i])))]
            d[x, y] = _cache[r, g, b] + (a,)
    return im


def perfilar(im):
    """Contour extérieur prune sombre, le même que celui des décors peints (scripts/pintar.py) : le personnage se détache."""
    out, d = im.copy(), im.load()
    o = out.load()
    vacio = lambda x, y: not (0 <= x < T and 0 <= y < T) or d[x, y][3] == 0
    for y in range(T):
        for x in range(T):
            if d[x, y][3] and any(vacio(x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                o[x, y] = (46, 27, 58, 255)
    return out


def tonos(tiles, nombres, n=4):
    """Ajoute à la palette les n couleurs les plus présentes de ces sols."""
    from collections import Counter
    c = Counter(im.getpixel((x, y))[:3] for k in nombres for im in [tiles[k]] for y in range(T) for x in range(T) if im.getpixel((x, y))[3])
    for col, _ in c.most_common(n):
        if col not in _PAL:
            _PAL.append(col)
            _PAL_LAB.append(_lab(col))
    _cache.clear()


def calmar(tiles, base, familia, k=0.55, umbral=70):
    """Sols plus calmes (DA épurée) : la texture de chaque sol se rapproche de la couleur moyenne de sa famille,
    pour que personnages et objets ressortent. Les pixels très différents (marquages, fleurs) restent nets ;
    toute la famille vise la même couleur, donc pas de raccord visible entre ses tuiles."""
    b = tiles[base]
    px = [p for p in (b.getpixel((x, y)) for y in range(b.height) for x in range(b.width)) if p[3]]
    ref = tuple(sum(p[i] for p in px) / len(px) for i in range(3))
    for n in familia:
        im = tiles[n].copy()
        d = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = d[x, y]
                if a and abs(r - ref[0]) + abs(g - ref[1]) + abs(b - ref[2]) < umbral:
                    d[x, y] = tuple(round(c + (m - c) * k) for c, m in zip((r, g, b), ref)) + (a,)
        tiles[n] = im


DECOR = ['hierba', 'hierba2', 'florecillas', 'guijarros', 'girasol', 'flor-roja', 'margarita', 'mata', 'helecho', 'tocon', 'roca', 'roca-gris',
         'maceta', 'grande-no', 'grande-ne', 'grande-so', 'grande-se']


def ninja(d):
    """Essai : sols, maisons, arbres et eau du pack Ninja Adventure (CC0, pixel-boy). Le mobilier urbain reste Kenney."""
    sheet = lambda f: Image.open(d / f'Tileset{f}.png').convert('RGBA')
    house, field, floor, nat, water, det, el = (sheet(f) for f in ('House', 'Field', 'Floor', 'Nature', 'Water', 'FloorDetail', 'Element'))
    over = lambda a, b: Image.alpha_composite(a.copy(), b)
    # sol uni de la couleur dominante : sur de grandes surfaces, les petits motifs répétés font une grille
    liso = lambda im: Image.new('RGBA', im.size, max(im.getcolors(256))[1])

    def arbre(couronne, fruits=False):
        """Un arbre d'une case de large sur deux de haut : la couronne ronde par-dessus le tronc."""
        im = Image.new('RGBA', (T, 2 * T))
        tronc = cell(nat, 13, 17).crop((5, 0, 11, 12))
        im.alpha_composite(tronc, (5, T))
        c = cell(nat, *couronne)
        if fruits:
            c = c.copy()
            for x, y in [(4, 5), (10, 4), (7, 9), (11, 10), (3, 11)]:
                c.putpixel((x, y), (232, 112, 60, 255))
        im.alpha_composite(c, (0, 6))
        return im.crop((0, T, T, 2 * T)), im.crop((0, 0, T, T))

    cesped = cell(field, 1, 4)
    n_bas, n_haut = arbre((10, 9), fruits=True)
    a_bas, a_haut = arbre((1, 10))
    h = lambda c, r: cell(house, c, r)
    return {
        'cesped': cesped, 'cesped2': cell(field, 3, 4), 'flores': over(cesped, cell(det, 5, 2)),
        'adoquin': liso(cell(field, 3, 9)), 'baldosa': liso(cell(field, 3, 0)), 'camino': cell(floor, 6, 8),
        'agua': cell(water, 1, 1), 'agua-n': cell(water, 1, 0), 'agua-s': cell(water, 1, 2), 'agua-o': cell(water, 0, 1), 'agua-e': cell(water, 2, 1),
        'agua-no': cell(water, 0, 0), 'agua-ne': cell(water, 2, 0), 'agua-so': cell(water, 0, 2), 'agua-se': cell(water, 2, 2),
        'tejado': h(1, 0), 'tejado-i': h(0, 0), 'tejado-d': h(3, 0),
        'tejado-bajo': h(1, 1), 'tejado-bajo-i': h(0, 1), 'tejado-bajo-d': h(3, 1),
        'pared': h(2, 2), 'ventana': h(2, 2), 'puerta': h(1, 2), 'pared-i': h(0, 2), 'pared-d': h(3, 2),
        'pared-madera': h(6, 2), 'puerta-madera': h(5, 2),
        'naranjo': n_bas, 'naranjo-alto': n_haut, 'arbol': a_bas, 'arbol-alto': a_haut, 'arbusto': cell(nat, 0, 10),
        'valla': h(10, 4), 'valla-i': h(8, 4), 'valla-d': h(8, 4).transpose(Image.FLIP_LEFT_RIGHT),
        # se traversent (herbes, cailloux) ; le reste bloque
        'hierba': cell(det, 3, 2), 'hierba2': cell(det, 0, 2), 'florecillas': cell(det, 5, 2), 'guijarros': cell(det, 3, 0),
        'girasol': cell(nat, 0, 11), 'flor-roja': cell(nat, 3, 11), 'margarita': cell(nat, 6, 11), 'mata': cell(nat, 3, 10), 'helecho': cell(nat, 4, 11),
        'tocon': cell(nat, 4, 8), 'roca': cell(nat, 5, 13), 'roca-gris': cell(nat, 18, 17), 'maceta': cell(el, 8, 1),
        # un grand arbre de 2 × 2 cases : le haut passe au-dessus des personnages
        'grande-no': cell(nat, 16, 0), 'grande-ne': cell(nat, 17, 0), 'grande-so': cell(nat, 16, 1), 'grande-se': cell(nat, 17, 1),
    }


def main(town_dir, urban_dir, ninja_dir=None):
    town, urban = load(town_dir), load(urban_dir)
    tt = lambda c, r, fn=None: recolor(cell(town, c, r), fn) if fn else cell(town, c, r)
    uu = lambda c, r, fn=None: recolor(cell(urban, c, r), fn) if fn else cell(urban, c, r)
    mine = lambda name: dibujar.tile(dibujar.TILES[name])

    # nom → image 16 × 16 ; l'ordre fixe les numéros de tuile (Tiled, cartes)
    tiles = {
        # sols
        'cesped': tt(0, 0), 'cesped2': tt(1, 0), 'flores': tt(2, 0), 'camino': tt(7, 3),
        'adoquin': uu(1, 4), 'baldosa': uu(9, 4),
        'calle': uu(9, 17), 'raya-h': uu(1, 16), 'raya-v': uu(2, 17), 'cebra': uu(0, 15),
        # eau (bassins, fleuve) : centre et bords
        'agua': uu(9, 7), 'agua-n': uu(9, 6), 'agua-s': uu(9, 8), 'agua-o': uu(8, 7), 'agua-e': uu(10, 7),
        'agua-no': uu(8, 6), 'agua-ne': uu(10, 6), 'agua-so': uu(8, 8), 'agua-se': uu(10, 8),
        # maisons blanchies à la chaux, toits de tuiles
        'tejado': tt(5, 4), 'tejado-bajo': tt(5, 5), 'tejado-pico': tt(7, 5),
        'pared': tt(5, 6, blanqueo), 'ventana': tt(4, 7, blanqueo), 'puerta': tt(5, 7, blanqueo),
        'pared-madera': tt(1, 6), 'puerta-madera': tt(1, 7),
        # pierre : tour, muraille rouge du palais
        'almena': tt(4, 8), 'piedra': tt(6, 10), 'arco-piedra': tt(4, 9),
        'almena-roja': tt(4, 8, rojo), 'muralla': tt(6, 10, rojo),
        # végétation et mobilier urbain
        # les arbres font deux cases : le bas bloque, le haut passe au-dessus des personnages
        'naranjo': tt(3, 1), 'naranjo-alto': tt(3, 0), 'arbol': tt(4, 1), 'arbol-alto': tt(4, 0), 'arbusto': tt(5, 0),
        'farola': uu(7, 7), 'farola-alta': uu(7, 6), 'banco': uu(3, 14),
        'puesto': uu(7, 10), 'puesto2': uu(7, 11), 'buzon': uu(9, 11), 'papelera': uu(10, 10),
        'valla': tt(9, 6), 'cartel': tt(11, 6),
        # dessinés pour le jeu
        'puente': mine('puente'), 'reloj': reloj(tt(5, 6, blanqueo), mine('reloj')), 'arco': mine('arco'), 'cesta': mine('cesta'), 'plano': mine('plano'),
    }
    # bouts des rangées de maisons : ici les pièces du milieu (le pack Ninja a de vrais bouts)
    for n in ('tejado', 'tejado-bajo', 'pared', 'valla'):
        tiles[n + '-i'] = tiles[n + '-d'] = tiles[n]
    # décor du pack Ninja (herbes, fleurs, rochers, grands arbres) : vide sans lui
    for n in DECOR:
        tiles[n] = Image.new('RGBA', (T, T))
    if ninja_dir:
        tiles.update(ninja(Path(ninja_dir)))
    OUT.mkdir(parents=True, exist_ok=True)
    # la fête (5e La familia), en dernier : les numéros des autres tuiles ne bougent pas
    recorte = lambda o: o[0].crop((o[1] - 8, o[2] - 15, o[1] + 8, o[2] + 1))
    festivas = {'altar': fiesta.altar().resize((T, T), Image.BOX), 'velas': recorte(fiesta.velas(1)), 'calabaza': recorte(fiesta.calabaza(1)),
                **{n: fiesta.retrato(**r) for n, r in fiesta.RETRATOS.items()}}
    tiles.update(festivas)
    # sols calmes, par familles qui se touchent sur les cartes
    for base, fam in [('cesped', ['cesped', 'cesped2', 'flores']), ('calle', ['calle', 'raya-h', 'raya-v', 'cebra']),
                      ('baldosa', ['baldosa']), ('adoquin', ['adoquin']), ('camino', ['camino'])]:
        calmar(tiles, base, fam)
    # personnages : 4 directions × 2 images (immobile, pas), comme avant
    # dans le pack urbain : 6 personnages de 3 lignes ; colonnes 23 gauche, 24 face, 25 dos, 26 droite
    cols = {'abajo': 24, 'izquierda': 23, 'derecha': 26, 'arriba': 25}
    def urbano(n, fn=None):
        out = []
        for d in dibujar.DIRS:
            for k in (0, 1):
                out.append(uu(cols[d], n * 3 + k, fn))
        return out
    cast = {
        'jugador': urbano(0),
        'florista': urbano(1),
        'guia': urbano(4),
        'abuelo': urbano(2),
        # le touriste : chemise verte → bleue, cheveux roux → blonds
        'turista': urbano(0, ropa([(0.3, 0.5, 0.4, 0.3, 0.6), (0.04, 0.07, 0.55, 0.7, 0.13)])),
        'taquillera': urbano(5),
        # la voisine : même silhouette que Lola, haut rouge → violet
        'vecina': urbano(1, ropa([(0.0, 0.015, 0.55, 0.5, 0.8), (0.98, 1.0, 0.55, 0.5, 0.8)])),
        'jardinero': urbano(3),
    }
    cast['totopo'] = criaturas.totopo()
    cast['silencio'] = criaturas.silencio()

    # 5e « La familia » : la famille de Lucía et des voisins qui leur ressemblent (les leurres)
    camisa = lambda h0, h1, nh: ropa([(h0, h1, 0.3, 0.3, nh)])
    verde = lambda nh: camisa(0.3, 0.5, nh)         # chemise verte (personnages 0 et 2)
    rojo_ = lambda nh: ropa([(0.0, 0.015, 0.55, 0.5, nh), (0.98, 1.0, 0.55, 0.5, nh)])  # haut rouge (personnage 1)
    fam = lambda n, fn=None, **r: rasgos(urbano(n, fn), n, dibujar.DIRS, **r)
    cast.update({
        'lucia': fam(1, pelo='negro'),
        'carmen': fam(1, rojo_(0.8), pelo='castano', gafas=True),
        'elena': fam(1, rojo_(0.5), pelo='castano'),
        'marta': fam(0, verde(0.9), pelo='castano', gafas=True),
        'javier': fam(0, verde(0.6), pelo='negro', barba=True),
        'luis': fam(0, verde(0.15), pelo='negro'),
        'miguel': fam(0, verde(0.0), pelo='castano', barba=True),
        'pablo': fam(0, pelo='rubio', gorra=True),
        'diego': fam(0, verde(0.75), pelo='rubio'),
        'hugo': fam(0, pelo='negro', gorra=True),
        'sara': fam(1, rojo_(0.92), pelo='rubio', trenzas=True),
        'ines': fam(1, rojo_(0.92), pelo='rubio'),
        'nuria': fam(1, rojo_(0.55), pelo='pelirrojo', trenzas=True),
        'toby': perro(criaturas.totopo()),
        'antonio': fam(2, pelo='gris', bigote=True),
        'ramon': fam(2, verde(0.6), pelo='gris', barba=True),
        'rosa': fam(5, pelo='blanco', gafas=True),
        'pilar': fam(5, pelo='blanco'),
        'mercedes': fam(5, pelo='gris', gafas=True),
    })
    # palette unique ; deux personnages différents (les leurres de « La familia ») doivent le rester
    def ecarts(x, y):
        """Nombre de pixels qui distinguent deux personnages (toutes leurs images)."""
        return sum(p != q for fx, fy in zip(x, y) for p, q in zip(fx.tobytes()[::1], fy.tobytes()[::1]))
    noms = list(cast)
    avant = {(a, b): ecarts(cast[a], cast[b]) for i, a in enumerate(noms) for b in noms[i + 1:]}
    cast = {n: [paletizar(f) for f in fr] for n, fr in cast.items()}
    for (a, b), e in avant.items():
        assert ecarts(cast[a], cast[b]) >= e * 0.5, f'palette : {a} et {b} se ressemblent trop ({e} → {ecarts(cast[a], cast[b])})'
    cast = {n: [perfilar(f) for f in fr] for n, fr in cast.items()}
    chars = Image.new('RGBA', (T * 8, T * len(cast)), (0, 0, 0, 0))
    for r, frames in enumerate(cast.values()):
        for c, im in enumerate(frames):
            chars.paste(im, (c * T, r * T))
    chars.save(OUT / 'personajes.png')

    # chaque sol garde ses propres tons (sinon deux tons voisins tombent sur deux couleurs de la palette : mouchetures)
    for fam in [['cesped', 'cesped2'], ['calle', 'raya-h', 'raya-v'], ['baldosa'], ['adoquin'], ['camino'], ['agua']]:
        tonos(tiles, fam)
    sheet = Image.new('RGBA', (T * len(tiles), T), (0, 0, 0, 0))
    for i, im in enumerate(tiles.values()):
        sheet.paste(im if list(tiles)[i] in festivas else paletizar(im), (i * T, 0))
    sheet.save(OUT / 'teselas.png')

    (ROOT / 'src' / 'world' / 'graficos.ts').write_text(
        '/** Fichier généré par scripts/atlas.py : ordre des tuiles et des personnages dans les images. Ne pas modifier à la main. */\n'
        f'export const TESELAS = {list(tiles)!r};\n'
        f'export const PERSONAJES = {list(cast)!r};\n')
    print(len(tiles), 'tuiles,', len(cast), 'personnages')


if __name__ == '__main__':
    main(*sys.argv[1:4])
