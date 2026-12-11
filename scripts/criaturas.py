"""
Totopo (le xoloitzcuintle) et le Silencio, dessinés pour le jeu dans le style des packs Kenney :
contour d'un pixel, formes rondes, trois tons par couleur. 4 directions × 2 images (immobile, pas).
"""
from PIL import Image

T = 16
PAL = {
    '.': None,
    # Totopo : chien nu gris ardoise, houppe claire, yeux ambre, langue rose
    'O': (46, 39, 56), 'D': (72, 68, 92), 'M': (101, 97, 125), 'L': (138, 134, 163), 'H': (190, 186, 210),
    'E': (255, 190, 70), 'w': (255, 248, 236), 'P': (236, 120, 140), 'N': (30, 26, 38),
    # le Silencio : brume lavande, yeux creux
    'o': (78, 72, 104), 'd': (122, 119, 164), 'm': (160, 156, 202), 'l': (206, 203, 232), 'v': (46, 40, 60), 'g': (150, 230, 255),
}

PERRO = {
    'abajo': [
        '................',
        '..OO........OO..',
        '.OLDO......ODLO.',
        '.OLMDO.OO.ODMLO.',
        '..OMMDOHHODMMO..',
        '..OMMMMHHMMMMO..',
        '..OMEwMMMMEwMO..',
        '..OMEEMMMMEEMO..',
        '...OMMMNNMMMO...',
        '....OMMPPMMO....',
        '...ODMMOOMMDO...',
        '..ODMLLMMLLMDO..',
        '..OMMMMMMMMMMO..',
        '..ODMMO..OMMDO..',
        '..OOOO....OOOO..',
        '................',
    ],
    'arriba': [
        '................',
        '..OO........OO..',
        '.ODDO......ODDO.',
        '.ODMDO.OO.ODMDO.',
        '..OMMDOHHODMMO..',
        '..OMMMMHHMMMMO..',
        '..OMMMMMMMMMMO..',
        '..OMMMMMMMMMMO..',
        '...OMMMMMMMMO...',
        '....OMMMMMMO....',
        '...ODMMMMMMDO...',
        '..ODMMLLLLMMDO..',
        '..OMMMMMMMMMMO..',
        '..ODMMOOOOMMDO..',
        '..OOOO.OO.OOOO..',
        '.......OO.......',
    ],
    'izquierda': [
        '................',
        '...OO...........',
        '..OLDO..........',
        '..OLMDOO........',
        '.OOMMMHHO.......',
        'ONMMMMMMMO......',
        'OPMEwMMMMOOOOOO.',
        '.OOMEMMMMMMMMMDO',
        '...OMMMMLLLLMMDO',
        '...OMMMMMMMMMMDO',
        '....OMMMMMMMMMO.',
        '....ODMOOOODMO..',
        '....ODO....ODO..',
        '....OOO....OOO..',
        '................',
        '................',
    ],
}
PERRO['derecha'] = [r[::-1] for r in PERRO['izquierda']]

SILENCIO = [
    '................',
    '.....oooooo.....',
    '...oolllllmoo...',
    '..olllllllmmdo..',
    '.ollmmmmmmmmddo.',
    '.olmvvmmmmvvmdo.',
    'olmmvgmmmmvgmmdo',
    'olmmvvmmmmvvmmdo',
    'olmmmmmmmmmmmmdo',
    'olmmmmmvvmmmmmdo',
    '.olmmmmmmmmmmdo.',
    '.olmmmmmmmmmmdo.',
    'olmmdmmmdmmmdmdo',
    'oddo.oddo.oddo..',
    '.oo...oo...oo...',
    '................',
]

DIRS = ['abajo', 'izquierda', 'derecha', 'arriba']


def tile(rows):
    assert len(rows) == T and all(len(r) == T for r in rows), [len(r) for r in rows]
    im = Image.new('RGBA', (T, T), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if PAL[ch]:
                im.putpixel((x, y), PAL[ch] + (255,))
    return im


def paso(rows):
    """Image de marche : le corps monte d'un pixel, les pattes restent au sol."""
    return list(rows[1:12]) + ['.' * T] + list(rows[12:])


def totopo():
    out = []
    for d in DIRS:
        out += [tile(PERRO[d]), tile(paso(PERRO[d]))]
    return out


def silencio():
    flota = ['.' * T] + SILENCIO[:-1]  # il flotte : une image un pixel plus bas
    return [tile(SILENCIO), tile(flota)] * 4
