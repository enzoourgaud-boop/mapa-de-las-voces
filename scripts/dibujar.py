"""
Graphismes du jeu, dessinés pixel par pixel (créations originales, aucune image extérieure).
Produit public/graficos/teselas.png (tuiles 16 × 16, pour Tiled et Phaser)
et public/graficos/personajes.png (personnages 16 × 16, 4 directions × 2 pas).

Relancer après une modification :  python3 scripts/dibujar.py
"""
from pathlib import Path
from PIL import Image

T = 16
OUT = Path(__file__).resolve().parent.parent / 'public' / 'graficos'

# palette commune (celle du jeu Cempasúchil, plus des tons de ville andalouse)
P = {
    '.': None,
    'k': (26, 15, 43), 'K': (61, 37, 96),          # contour, ombre violette
    'w': (255, 248, 236), 'W': (232, 222, 206),    # chaux, chaux ombrée
    'y': (255, 210, 63), 'Y': (214, 160, 30),      # ocre, ocre sombre
    'o': (255, 159, 28), 'O': (181, 98, 10),       # orange, orange sombre
    'r': (205, 70, 49), 'R': (140, 44, 38),        # terre cuite, brique
    'g': (98, 170, 80), 'G': (56, 118, 62), 'h': (140, 200, 96),  # verts
    'b': (34, 120, 200), 'B': (20, 70, 140), 'c': (120, 200, 240),  # bleus azulejo, eau
    's': (214, 200, 178), 'S': (176, 160, 138),    # pavés
    'd': (150, 150, 160), 'D': (110, 110, 122),    # pierre
    'm': (130, 82, 50), 'M': (90, 56, 34),         # bois
    'p': (255, 61, 139), 'f': (240, 196, 160), 'F': (198, 140, 104),  # rose, peau claire, peau
    'n': (70, 45, 30), 'z': (60, 60, 70), 'Z': (30, 30, 38),  # cheveux, gris xolo
}


def tile(rows):
    assert len(rows) == T and all(len(r) == T for r in rows), rows
    im = Image.new('RGBA', (T, T), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            c = P[ch]
            if c:
                im.putpixel((x, y), c + (255,))
    return im


def fill(ch):
    return [ch * T] * T


TILES = {
    # 1 : pavés de la plaza
    'adoquin': [
        'ssssSssssssSssss', 'ssssSssssssSssss', 'SSSSSSSSSSSSSSSS', 'ssssssssSsssssss',
        'ssssssssSsssssss', 'ssssssssSsssssss', 'SSSSSSSSSSSSSSSS', 'ssSssssssssSssss',
        'ssSssssssssSssss', 'ssSssssssssSssss', 'SSSSSSSSSSSSSSSS', 'sssssssSssssssSs',
        'sssssssSssssssSs', 'sssssssSssssssSs', 'SSSSSSSSSSSSSSSS', 'ssssSssssssSssss'],
    # 2 : herbe
    'cesped': [
        'gggggggggggggggg', 'ggghgggggggggggg', 'gggggggggggghggg', 'gggggggGgggggggg',
        'gggggggggggggggg', 'ghgggggggggggggg', 'gggggggggghggggg', 'gggggGgggggggggg',
        'gggggggggggggggg', 'gggggggggggggGgg', 'gghggggggggggggg', 'gggggggggggggggg',
        'ggggggghgggggggg', 'gggGgggggggggggg', 'gggggggggggghggg', 'gggggggggggggggg'],
    # 3 : rue (asphalte clair)
    'calle': fill('d')[:7] + ['dddddddddddddddd'] + ['ddddddddDDDDdddd'] + fill('d')[:7],
    # 4 : mur blanchi à la chaux, plinthe ocre
    'pared': fill('w')[:4] + ['wwwwwwWwwwwwwwww'] + fill('w')[:6] + ['WWWWWWWWWWWWWWWW', 'yyyyyyyyyyyyyyyy', 'yyyyyyyyyyyyyyyy', 'YYYYYYYYYYYYYYYY', 'YYYYYYYYYYYYYYYY'],
    # 5 : toit en tuiles
    'tejado': ['rRrRrRrRrRrRrRrR', 'rrrrrrrrrrrrrrrr', 'RRRRRRRRRRRRRRRR', 'RrRrRrRrRrRrRrRr',
               'rrrrrrrrrrrrrrrr', 'RRRRRRRRRRRRRRRR'] * 2 + ['rRrRrRrRrRrRrRrR', 'rrrrrrrrrrrrrrrr', 'RRRRRRRRRRRRRRRR', 'kkkkkkkkkkkkkkkk'],
    # 6 : porte en bois dans le mur
    'puerta': ['wwwwwkkkkkkwwwww', 'wwwwkmmmmmmkwwww', 'wwwkmmMmmMmmkwww', 'wwwkmmMmmMmmkwww',
               'wwwkmmMmmMmmkwww', 'wwwkmmmmmmmmkwww', 'wwwkmmMmmMmmkwww', 'wwwkmmMmmMmymkww',
               'wwwkmmMmmMmmkwww', 'wwwkmmmmmmmmkwww', 'wwwkmmMmmMmmkwww', 'WWWkmmMmmMmmkWWW',
               'yyykmmMmmMmmkyyy', 'yyykmmmmmmmmkyyy', 'YYYkmmmmmmmmkYYY', 'YYYkkkkkkkkkkYYY'],
    # 7 : fenêtre à grille et géraniums
    'ventana': ['wwwwwwwwwwwwwwww', 'wwkkkkkkkkkkkkww', 'wwkBkBkBkBkBkBww', 'wwkBkBkBkBkBkBww',
                'wwkkkkkkkkkkkkww', 'wwkBkBkBkBkBkBww', 'wwkBkBkBkBkBkBww', 'wwkkkkkkkkkkkkww',
                'wpgpprgpprgpgpw', 'wgGgGgGgGgGgGgGw', 'wwMMMMMMMMMMMMww', 'WWWWWWWWWWWWWWWW',
                'yyyyyyyyyyyyyyyy', 'yyyyyyyyyyyyyyyy', 'YYYYYYYYYYYYYYYY', 'YYYYYYYYYYYYYYYY'],
    # 8 : eau de la fontaine
    'agua': ['cccccccccccccccc', 'cbbcccccccbbcccc', 'cccccccccccccccc', 'ccccbbcccccccbbc',
             'cccccccccccccccc', 'cbcccccccbbccccc', 'cccccccccccccccc', 'ccccccbbcccccccc',
             'cccccccccccccccc', 'cbbcccccccccbbcc', 'cccccccccccccccc', 'ccccccbbcccccccc',
             'cccccccccccccccc', 'cccbccccccbbcccc', 'cccccccccccccccc', 'cccccccccccccccc'],
    # 9 : margelle de pierre
    'piedra': ['DDDDDDDDDDDDDDDD', 'dddddddDdddddddd', 'dddddddDdddddddd', 'DDDDDDDDDDDDDDDD',
               'dddDddddddddDddd', 'dddDddddddddDddd', 'DDDDDDDDDDDDDDDD', 'dddddddDdddddddd',
               'dddddddDdddddddd', 'DDDDDDDDDDDDDDDD', 'dddDddddddddDddd', 'dddDddddddddDddd',
               'DDDDDDDDDDDDDDDD', 'dddddddDdddddddd', 'dddddddDdddddddd', 'DDDDDDDDDDDDDDDD'],
    # 10 : oranger en pot sur les pavés
    'naranjo': ['sssssGGGGGGsssss', 'sssGGgggggggGsss', 'ssGgggoggggogGss', 'sGgogggggggggGGs',
                'sGgggggghggoggGs', 'GgggoggggggggggG', 'GgggggggoggggggG', 'GggoggggggggogGG',
                'sGggggggggggggGs', 'sGGggoggggogGGss', 'ssGGGggggggGGsss', 'sssssGGmmGGsssss',
                'sssssssmmsssssss', 'ssssssRRRRssssss', 'sssssRrrrrRsssss', 'ssssssRRRRssssss'],
    # 11 : banc
    'banco': ['ssssssssssssssss', 'ssssssssssssssss', 'ssssssssssssssss', 'ssssssssssssssss',
              'sbbbbbbbbbbbbbbs', 'sbcbcbcbcbcbcbbs', 'sbbbbbbbbbbbbbbs', 'smmmmmmmmmmmmmms',
              'sMMMMMMMMMMMMMMs', 'sdsssssssssssdss', 'sdsssssssssssdss', 'sDsssssssssssDss',
              'ssssssssssssssss', 'ssssssssssssssss', 'ssssssssssssssss', 'ssssssssssssssss'],
    # 12 : sol d'azulejos bleus
    'azulejo': ['wbbbwwwwwwwwbbbw', 'bwbbbwwwwwwbbbwb', 'bbwbbbwwwwbbbwbb', 'bbbwbbbwwbbbwbbb',
                'wbbbwbbbbbbwbbbw', 'wwbbbwbccbwbbbww', 'wwwbbbbccbbbbwww', 'wwwwbbccccbbwwww',
                'wwwwbbccccbbwwww', 'wwwbbbbccbbbbwww', 'wwbbbwbccbwbbbww', 'wbbbwbbbbbbwbbbw',
                'bbbwbbbwwbbbwbbb', 'bbwbbbwwwwbbbwbb', 'bwbbbwwwwwwbbbwb', 'wbbbwwwwwwwwbbbw'],
    # 13 : réverbère sur les pavés
    'farola': ['sssssskkkksssss', 'ssssskyyyyksssss', 'ssssskyyyyksssss', 'sssssskkkkssssss',
               'sssssssZZsssssss', 'sssssssZZsssssss', 'sssssssZZsssssss', 'sssssssZZsssssss',
               'sssssssZZsssssss', 'sssssssZZsssssss', 'sssssssZZsssssss', 'sssssssZZsssssss',
               'ssssssZZZZssssss', 'sssssZZZZZZsssss', 'ssssssssssssssss', 'ssssssssssssssss'],
    # 14 : panier de fleurs (objet à trouver)
    'cesta': ['................', '................', '.....o..p..o....', '....ogo.pp.ogo..',
              '...oogpppogoo...', '...gogoopogog...', '..kkkkkkkkkkkk..', '..kYyYyYyYyYyk..',
              '..kyYyYyYyYyYk..', '..kYyYyYyYyYyk..', '...kyYyYyYyYk...', '...kYyYyYyYyk...',
              '....kkkkkkkk....', '................', '................', '................'],
    # 15 : plan de la ville plié (objet à trouver)
    'plano': ['................', '................', '................', '..kkkkkkkkkkkk..',
              '..kwwwbwwwwgwk..', '..kwwwbwwwgwwk..', '..kbbbbbbbbbbk..', '..kwwwbwwwwwwk..',
              '..kwrwbwwwwwwk..', '..kwwwbwwwwwwk..', '..kwwwbbbbbbbk..', '..kwwwbwwwwwwk..',
              '..kkkkkkkkkkkk..', '................', '................', '................'],
    # 16 : passerelle en bois sur le fleuve
    'puente': ['MmmmmmmmmmmmmmmM', 'MmmmmmmmmmmmmmmM', 'MMMMMMMMMMMMMMMM', 'MmmmmmmmmmmmmmmM',
               'MmmmmmmmmmmmmmmM', 'MMMMMMMMMMMMMMMM', 'MmmmmmmmmmmmmmmM', 'MmmmmmmmmmmmmmmM',
               'MMMMMMMMMMMMMMMM', 'MmmmmmmmmmmmmmmM', 'MmmmmmmmmmmmmmmM', 'MMMMMMMMMMMMMMMM',
               'MmmmmmmmmmmmmmmM', 'MmmmmmmmmmmmmmmM', 'MMMMMMMMMMMMMMMM', 'MmmmmmmmmmmmmmmM'],
    # 17 : haute tour de pierre ocre, fenêtres en arc (une tour inventée, pas un monument réel)
    'torre': ['YyyyyyyyyyyyyyyY', 'YyyyyykkkkyyyyyY', 'YyyyykBBBBkyyyyY', 'YyyyykBBBBkyyyyY',
              'YyyyykBBBBkyyyyY', 'YyyyykkkkkkyyyyY', 'YYYYYYYYYYYYYYYY', 'YyyyyyyyyyyyyyyY',
              'YykkkyyyyyykkkyY', 'YkBBBkyyyykBBBkY', 'YkBBBkyyyykBBBkY', 'YkkkkkyyyykkkkkY',
              'YyyyyyyyyyyyyyyY', 'YYYYYYYYYYYYYYYY', 'YyyyyyyyyyyyyyyY', 'YyyyyyyyyyyyyyyY'],
    # 18 : façade de la gare, avec son horloge
    'reloj': ['wwwwwkkkkkkwwwww', 'wwwwkwwwwwwkwwww', 'wwwkwwwkwwwwkwww', 'wwwkwwwkwwwwkwww',
              'wwwkwwwkkkwwkwww', 'wwwkwwwwwwwwkwww', 'wwwwkwwwwwwkwwww', 'wwwwwkkkkkkwwwww',
              'wwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwww', 'WWWWWWWWWWWWWWWW', 'yyyyyyyyyyyyyyyy',
              'yyyyyyyyyyyyyyyy', 'YYYYYYYYYYYYYYYY', 'YYYYYYYYYYYYYYYY', 'YYYYYYYYYYYYYYYY'],
    # 19 : arcs bicolores (rouge et blanc), pour évoquer Córdoba sans reproduire un monument
    'arco': ['wwwwwwwwwwwwwwww', 'wwwwwrrwwrrwwwww', 'wwwrrwwrrwwrrwww', 'wwrwwkkkkkkwwrww',
             'wrwkkkkkkkkkkwrw', 'wwkkkkkkkkkkkkww', 'wrkkkkkkkkkkkkrw', 'wwkkkkkkkkkkkkww',
             'dDkkkkkkkkkkkkDd', 'dDkkkkkkkkkkkkDd', 'dDkkkkkkkkkkkkDd', 'dDkkkkkkkkkkkkDd',
             'dDkkkkkkkkkkkkDd', 'dDkkkkkkkkkkkkDd', 'DDDDDDDDDDDDDDDD', 'dddddddddddddddd'],
    # 20 : muraille rouge du palais sur la colline (Granada)
    'muralla': ['rRrRrRrRrRrRrRrR', 'RRRRRRRRRRRRRRRR', 'rrrrRrrrrrrrRrrr', 'rrrrRrrrrrrrRrrr',
                'RRRRRRRRRRRRRRRR', 'rrRrrrrrrRrrrrrr', 'rrRrrrrrrRrrrrrr', 'RRRRRRRRRRRRRRRR',
                'rrrrRrrrrrrrRrrr', 'rrrrRrrrrrrrRrrr', 'RRRRRRRRRRRRRRRR', 'rrRrrrrrrRrrrrrr',
                'rrRrrrrrrRrrrrrr', 'RRRRRRRRRRRRRRRR', 'rrrrRrrrrrrrRrrr', 'RRRRRRRRRRRRRRRR'],
}
# corrige deux lignes trop courtes ou trop longues, plus lisible que de recompter à la main
TILES['farola'][0] = 'ssssssskkkksssss'
TILES['ventana'][8] = 'wpgpprgpprgpgpgw'
TILE_ORDER = list(TILES)  # l'ordre fixe les numéros de tuile (1 = première)

# ---------- personnages : une silhouette, des couleurs différentes ----------
# lettres : H cheveux, F peau, T haut, L bas, E yeux, C chaussures
HUMAN = {
    'abajo': [
        '................', '.....kkkkkk.....', '....kHHHHHHk....', '...kHHHHHHHHk...',
        '...kHFFFFFFHk...', '...kFEFFFFEFk...', '...kFFFFFFFFk...', '....kFFppFFk....',
        '...kTTTTTTTTk...', '..kFkTTTTTTkFk..', '..kFkTTTTTTkFk..', '...kkTTTTTTkk...',
        '....kLLkkLLk....', '....kLLk.kLLk...', '....kCCk.kCCk...', '.....kk...kk....'],
    'arriba': [
        '................', '.....kkkkkk.....', '....kHHHHHHk....', '...kHHHHHHHHk...',
        '...kHHHHHHHHk...', '...kHHHHHHHHk...', '...kHHHHHHHHk...', '....kHHHHHHk....',
        '...kTTTTTTTTk...', '..kFkTTTTTTkFk..', '..kFkTTTTTTkFk..', '...kkTTTTTTkk...',
        '....kLLkkLLk....', '....kLLk.kLLk...', '....kCCk.kCCk...', '.....kk...kk....'],
    'izquierda': [
        '................', '.....kkkkkk.....', '....kHHHHHHk....', '...kHHHHHHHHk...',
        '...kFFFFHHHHk...', '...kEFFFFHHHk...', '...kFFFFFFHHk...', '....kpFFFFk.....',
        '....kTTTTTTk....', '....kTTFkTTk....', '....kTTFkTTk....', '....kkTTTTkk....',
        '.....kLLLLk.....', '.....kLLkLk.....', '.....kCCkCk.....', '......kk.k......'],
}
HUMAN['derecha'] = [row[::-1] for row in HUMAN['izquierda']]


# chien xoloitzcuintle : gris ardoise, oreilles dressées, petite houppe
DOG = {
    'abajo': [
        '................', '................', '...kk......kk...', '..kZzk....kzZk..',
        '..kzzzkkkkzzzk..', '...kzzzzzzzzk...', '...kzEzzzzEzk...', '...kzzzZZzzzk...',
        '....kzzpzzzk....', '....kkzzzzkk....', '...kzzzzzzzzk...', '...kzzzzzzzzk...',
        '...kzzzzzzzzk...', '...kzk.kk.kzk...', '...kZk....kZk...', '....k......k....'],
    'arriba': [
        '................', '................', '...kk......kk...', '..kZzk....kzZk..',
        '..kzzzkkkkzzzk..', '...kzzzzzzzzk...', '...kzzzzzzzzk...', '...kzzzzzzzzk...',
        '....kzzzzzzk....', '....kkzzzzkk....', '...kzzzzzzzzk...', '...kzzzzzzzzk...',
        '...kzzzzzzzzk...', '...kzk.kk.kzk...', '...kZk.kZk.kZk..', '....k...k...k...'],
    'izquierda': [
        '................', '................', '...kk...........', '..kZzk..........',
        '..kzzzk.........', '.kzEzzzk........', 'kZzzzzzkkkkkkk..', 'kpzzzzzzzzzzzzk.',
        '.kkzzzzzzzzzzzk.', '...kzzzzzzzzzzkk', '...kzzzzzzzzzzk.', '....kzzzzzzzzk..',
        '....kzk.kk.kzk..', '....kZk.kk.kZk..', '.....k......k...', '................'],
}
DOG['derecha'] = [row[::-1] for row in DOG['izquierda']]

DIRS = ['abajo', 'izquierda', 'derecha', 'arriba']
# chaque personnage : couleurs de cheveux, peau, haut, bas, yeux, chaussures
CAST = {
    'jugador': {'H': 'n', 'F': 'f', 'T': 'b', 'L': 'B', 'E': 'k', 'C': 'M'},
    'florista': {'H': 'Z', 'F': 'F', 'T': 'p', 'L': 'r', 'E': 'k', 'C': 'k'},
    'guia': {'H': 'O', 'F': 'f', 'T': 'y', 'L': 'G', 'E': 'k', 'C': 'M'},
    'abuelo': {'H': 'W', 'F': 'F', 'T': 'g', 'L': 'z', 'E': 'k', 'C': 'k'},
    'turista': {'H': 'y', 'F': 'f', 'T': 'c', 'L': 'b', 'E': 'k', 'C': 'w'},
    'taquillera': {'H': 'n', 'F': 'F', 'T': 'r', 'L': 'k', 'E': 'k', 'C': 'k'},
    'vecina': {'H': 'Z', 'F': 'f', 'T': 'g', 'L': 'p', 'E': 'k', 'C': 'M'},
    'jardinero': {'H': 'M', 'F': 'F', 'T': 'G', 'L': 'm', 'E': 'k', 'C': 'k'},
}

# le Silencio : une brume grise sans visage, qui flotte
SILENCIO = ['................', '.....DDDDDD.....', '...DDddddddDD...', '..DddddddddddD..',
            '.DdddkddddkdddD.', '.DddddddddddddD.', 'DddddddddddddddD', 'DddddddddddddddD',
            'DddddddddddddddD', '.DdddddddddddddD', '.DddddddddddddD.', 'DdddddddddddddD.',
            '.DddD.DddD.DddD.', '..DD...DD...DD..', '................', '................']


def recolor(rows, mapping):
    return [''.join(mapping.get(ch, ch) for ch in row) for row in rows]


def frames(sprite, mapping):
    out = []
    for d in DIRS:
        base = recolor(sprite[d], mapping)
        out += [base, recolor(walk(sprite[d]), mapping)]
    return out


def walk(rows):
    """Deuxième pas : le corps descend d'un pixel, ce qui suffit à faire « marcher » en pixel art."""
    return ['.' * T] + list(rows[:-1])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sheet = Image.new('RGBA', (T * len(TILE_ORDER), T), (0, 0, 0, 0))
    for i, name in enumerate(TILE_ORDER):
        sheet.paste(tile(TILES[name]), (i * T, 0))
    sheet.save(OUT / 'teselas.png')

    cast = list(CAST) + ['totopo', 'silencio']
    chars = Image.new('RGBA', (T * 8, T * len(cast)), (0, 0, 0, 0))
    for r, who in enumerate(cast):
        if who == 'silencio':
            fr = [SILENCIO, walk(SILENCIO)] * 4
        else:
            fr = frames(DOG, {'E': 'y'}) if who == 'totopo' else frames(HUMAN, CAST[who])
        for c, f in enumerate(fr):
            chars.paste(tile(f), (c * T, r * T))
    chars.save(OUT / 'personajes.png')
    # le jeu lit l'ordre des tuiles et des personnages dans ce fichier généré : une seule source
    (OUT.parent.parent / 'src' / 'world' / 'graficos.ts').write_text(
        '/** Fichier généré par scripts/dibujar.py : ordre des tuiles et des personnages dans les images. Ne pas modifier à la main. */\n'
        f'export const TESELAS = {TILE_ORDER!r};\n'
        + f'export const PERSONAJES = {cast!r};\n')
    print('tuiles :', ', '.join(f'{i + 1}={n}' for i, n in enumerate(TILE_ORDER)))
    print('personnages (lignes) :', ', '.join(cast))


if __name__ == '__main__':
    main()
