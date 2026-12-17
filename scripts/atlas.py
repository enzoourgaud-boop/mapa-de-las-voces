"""
Planches de graphismes du jeu, assemblées à partir de deux packs libres de droits (CC0) de Kenney
(www.kenney.nl) : « Tiny Town » et « RPG Urban Pack », plus quelques dessins faits pour le jeu (scripts/dibujar.py) :
Totopo, le Silencio, le panier, le plan, le pont, la gare, les arcs.

Les packs ne sont pas dans le dépôt : télécharge-les (gratuits) et décompresse-les, puis lance
    python3 scripts/atlas.py <dossier tiny-town> <dossier rpg-urban-pack>
Produit public/graficos/teselas.png, public/graficos/personajes.png et src/world/graficos.ts.
"""
import colorsys
import sys
from pathlib import Path
from PIL import Image

import criaturas
import dibujar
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


def main(town_dir, urban_dir):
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
    OUT.mkdir(parents=True, exist_ok=True)
    # sols calmes, par familles qui se touchent sur les cartes
    for base, fam in [('cesped', ['cesped', 'cesped2', 'flores']), ('calle', ['calle', 'raya-h', 'raya-v', 'cebra']),
                      ('baldosa', ['baldosa']), ('adoquin', ['adoquin']), ('camino', ['camino'])]:
        calmar(tiles, base, fam)
    sheet = Image.new('RGBA', (T * len(tiles), T), (0, 0, 0, 0))
    for i, im in enumerate(tiles.values()):
        sheet.paste(im, (i * T, 0))
    sheet.save(OUT / 'teselas.png')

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
    chars = Image.new('RGBA', (T * 8, T * len(cast)), (0, 0, 0, 0))
    for r, frames in enumerate(cast.values()):
        for c, im in enumerate(frames):
            chars.paste(im, (c * T, r * T))
    chars.save(OUT / 'personajes.png')

    (ROOT / 'src' / 'world' / 'graficos.ts').write_text(
        '/** Fichier généré par scripts/atlas.py : ordre des tuiles et des personnages dans les images. Ne pas modifier à la main. */\n'
        f'export const TESELAS = {list(tiles)!r};\n'
        f'export const PERSONAJES = {list(cast)!r};\n')
    print(len(tiles), 'tuiles,', len(cast), 'personnages')


if __name__ == '__main__':
    main(*sys.argv[1:3])
