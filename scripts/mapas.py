"""
Cartes des quartiers : 4e Sevilla (Sevilla, Córdoba, Granada : lieux inventés, qui évoquent sans reproduire)
et 5e La familia (El Pueblo, un village inventé). Produit content/<niveau>/<quartier>/mapas/<carte>.tmj, au format de Tiled (on peut les ouvrir et les modifier dans Tiled).
Les tuiles viennent de public/graficos/teselas.png (scripts/atlas.py) ; leur ordre est lu dans src/world/graficos.ts.
Attention : relancer ce script écrase les modifications faites dans Tiled.

Relancer :  python3 scripts/mapas.py
"""
import json
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / 'content'
TILE_ORDER = eval(re.search(r'TESELAS = (\[.*?\]);', (ROOT / 'src' / 'world' / 'graficos.ts').read_text()).group(1))
GID = {n: i + 1 for i, n in enumerate(TILE_ORDER)}
# ce qui bloque le passage (le reste se traverse)
LIBRE = {'cesped', 'cesped2', 'flores', 'camino', 'adoquin', 'baldosa', 'calle', 'raya-h', 'raya-v', 'cebra', 'puente', 'farola-alta',
         'naranjo-alto', 'arbol-alto', 'cesta', 'plano', 'hierba', 'hierba2', 'florecillas', 'guijarros', 'grande-no', 'grande-ne',
         'retrato-trenzas', 'retrato-gafas', 'retrato-bigote', 'retrato-barba'}
BLOQUEA = set(TILE_ORDER) - LIBRE
CODE = {
    's': 'adoquin', 'B': 'baldosa', 'g': 'cesped', 'G': 'cesped2', 'f': 'flores', 'p': 'camino', 'c': 'calle', '-': 'raya-h', '|': 'raya-v',
    'z': 'cebra', '=': 'puente', 'T': 'tejado', 't': 'tejado-bajo', '^': 'tejado-pico', 'W': 'pared', 'V': 'ventana', 'P': 'puerta',
    'w': 'pared-madera', 'D': 'puerta-madera', 'Y': 'almena', 'X': 'piedra', 'o': 'arco-piedra', 'm': 'almena-roja', 'M': 'muralla',
    'R': 'reloj', 'A': 'arco', 'n': 'naranjo', 'N': 'naranjo-alto', 'a': 'arbol', 'á': 'arbol-alto', 'u': 'arbusto', 'L': 'farola', 'l': 'farola-alta', 'b': 'banco',
    'k': 'puesto', 'K': 'puesto2', 'e': 'buzon', 'q': 'papelera', 'v': 'valla', 'i': 'cartel',
    # bouts gauche et droit des rangées de maisons (posés par casas)
    '<': 'valla-i', '>': 'valla-d',
    # décor : herbes et cailloux (se traversent), plantes, souche, rochers, pot de fleurs
    ',': 'hierba', ';': 'hierba2', '*': 'florecillas', ':': 'guijarros', '1': 'girasol', '2': 'flor-roja', '3': 'margarita', '4': 'mata',
    '5': 'helecho', '6': 'tocon', '7': 'roca', '8': 'roca-gris', '9': 'maceta',
    '@no': 'grande-no', '@ne': 'grande-ne', '@so': 'grande-so', '@se': 'grande-se',
    # la fête (5e La familia) : ofrenda, bougies, courge
    'O': 'altar', 'J': 'velas', 'Q': 'calabaza',
    '(': 'tejado-i', ')': 'tejado-d', '[': 'tejado-bajo-i', ']': 'tejado-bajo-d', '{': 'pared-i', '}': 'pared-d',
}


class Mapa:
    def __init__(self, w, h, sol='s'):
        self.w, self.h = w, h
        self.suelo = [[sol] * w for _ in range(h)]
        self.alto = [['.'] * w for _ in range(h)]
        # au-dessus des personnages (le haut des réverbères) : ne bloque pas
        self.techo = [['.'] * w for _ in range(h)]
        self.objs = []

    def rect(self, layer, x, y, w, h, ch):
        grid = getattr(self, layer)
        for j in range(y, y + h):
            for i in range(x, x + w):
                grid[j][i] = ch

    def row(self, y, x, text, layer='alto'):
        """Pose une rangée ; « . » laisse la case libre."""
        for i, ch in enumerate(text):
            if ch != '.':
                getattr(self, layer)[y][x + i] = ch

    def casas(self, y, x, facade):
        """Une rangée de maisons : toit sur deux rangées, puis la façade (W mur, V fenêtre, P porte, « . » rien)."""
        for i, ch in enumerate(facade):
            if ch == '.':
                continue
            debut = i == 0 or facade[i - 1] == '.'
            fin = i == len(facade) - 1 or facade[i + 1] == '.'
            bout = 0 if debut == fin else 1 if debut else 2  # une maison d'une case n'a pas de bout
            self.alto[y][x + i] = 'T()'[bout]
            self.alto[y + 1][x + i] = 't[]'[bout]
            self.alto[y + 2][x + i] = '{}'[bout - 1] if bout and ch in 'WV' else ch

    def valla(self, y, x, n):
        """Une barrière de n cases, avec ses poteaux aux deux bouts."""
        self.row(y, x, '<' + 'v' * (n - 2) + '>' if n > 1 else 'v')

    def grande(self, x, y):
        """Un grand arbre : (x, y) est la case en haut à gauche ; le bas bloque, le haut passe au-dessus."""
        self.techo[y][x], self.techo[y][x + 1] = '@no', '@ne'
        self.alto[y + 1][x], self.alto[y + 1][x + 1] = '@so', '@se'

    def semis(self, seed, sols, dens=0.07):
        """Herbes et cailloux semés au hasard (toujours le même hasard) sur les sols donnés, hors objets et chemins."""
        rng = random.Random(seed)
        pris = {(o['x'] // 16, o['y'] // 16) for o in self.objs if o['type'] != 'zona'}
        for y in range(self.h):
            for x in range(self.w):
                if self.suelo[y][x] in sols and self.alto[y][x] == '.' and self.techo[y][x] == '.' and (x, y) not in pris and rng.random() < dens:
                    self.alto[y][x] = rng.choice(',;,*:' if self.suelo[y][x] in 'gG' else ',;::')

    def farola(self, x, y):
        self.alto[y][x] = 'L'
        if y > 0:
            self.techo[y - 1][x] = 'l'

    def agua(self, x, y, w, h):
        """Bassin ou fleuve, avec ses bords (centre, côtés, coins)."""
        for j in range(y, y + h):
            for i in range(x, x + w):
                n, s, o, e = j == y, j == y + h - 1, i == x, i == x + w - 1
                side = ('n' if n else 's' if s else '') + ('o' if o else 'e' if e else '')
                self.alto[j][i] = {'': '~', 'n': '~n', 's': '~s', 'o': '~o', 'e': '~e', 'no': '~no', 'ne': '~ne', 'so': '~so', 'se': '~se'}[side]

    def obj(self, name, type_, x, y, w=1, h=1, **props):
        o = {'name': name, 'type': type_, 'x': x * 16, 'y': y * 16, 'width': w * 16, 'height': h * 16, 'rotation': 0, 'visible': True}
        if props:
            o['properties'] = [{'name': k, 'type': 'string', 'value': v} for k, v in props.items()]
        self.objs.append(o)

    def arboles(self):
        """Chaque arbre posé (bas) reçoit sa tête dans la couche du dessus."""
        for y in range(1, self.h):
            for x in range(self.w):
                if self.alto[y][x] in ('n', 'a') and self.techo[y - 1][x] == '.':
                    self.techo[y - 1][x] = 'N' if self.alto[y][x] == 'n' else 'á'

    def tmj(self):
        self.arboles()
        def gid(ch):
            if ch == '.':
                return 0
            if ch.startswith('~'):
                return GID['agua' + ('-' + ch[1:] if len(ch) > 1 else '')]
            return GID[CODE[ch]]
        layer = lambda i, name, g: {'type': 'tilelayer', 'id': i, 'name': name, 'width': self.w, 'height': self.h, 'x': 0, 'y': 0, 'opacity': 1, 'visible': True,
                                     'data': [gid(ch) for row in g for ch in row]}
        objs = [{'id': k + 1, **o} for k, o in enumerate(self.objs)]
        return {
            'type': 'map', 'version': '1.10', 'tiledversion': '1.11.0', 'orientation': 'orthogonal', 'renderorder': 'right-down',
            'width': self.w, 'height': self.h, 'tilewidth': 16, 'tileheight': 16, 'infinite': False, 'nextlayerid': 5, 'nextobjectid': len(objs) + 1,
            'layers': [layer(1, 'suelo', self.suelo), layer(2, 'alto', self.alto), layer(3, 'techo', self.techo),
                       {'type': 'objectgroup', 'id': 4, 'name': 'objetos', 'draworder': 'topdown', 'x': 0, 'y': 0, 'opacity': 1, 'visible': True, 'objects': objs}],
            'tilesets': [{'firstgid': 1, 'name': 'teselas', 'image': '../../../../public/graficos/teselas.png', 'imagewidth': 16 * len(TILE_ORDER), 'imageheight': 16,
                          'tilewidth': 16, 'tileheight': 16, 'tilecount': len(TILE_ORDER), 'columns': len(TILE_ORDER), 'margin': 0, 'spacing': 0,
                          'tiles': [{'id': GID[n] - 1, 'type': n, 'properties': [{'name': 'bloquea', 'type': 'bool', 'value': True}]} for n in TILE_ORDER if n in BLOQUEA]}],
        }


def sevilla():
    m = Mapa(32, 24)
    # maisons du haut ; la calle del Sol (colonnes 24-25) descend du nord jusqu'au fleuve
    m.casas(0, 0, 'WVWPWVWVWVPWWVWVWPWVWVWV..WVWPWV')
    m.rect('suelo', 24, 0, 2, 19, 'c')
    m.rect('alto', 24, 0, 2, 3, '.')
    # la plaza de los Naranjos : pavés, fontaine au centre sur dalles de pierre, orangers, bancs, réverbères
    m.rect('suelo', 8, 5, 8, 6, 'B')
    for x, y in [(2, 5), (2, 6), (3, 6), (2, 9), (2, 10), (3, 9), (20, 5), (20, 6), (21, 6), (20, 9), (20, 10), (21, 9)]:
        m.suelo[y][x] = 'f' if (x + y) % 3 == 0 else 'g'
    m.agua(10, 6, 4, 4)
    for x, y in [(6, 4), (16, 4), (2, 5), (20, 5), (2, 10), (20, 10), (6, 11), (16, 11), (28, 5), (28, 10)]:
        m.alto[y][x] = 'n'
    for x, y in [(1, 4), (21, 4), (1, 11), (21, 11), (27, 7)]:
        m.farola(x, y)
    m.alto[7][2] = m.alto[7][21] = m.alto[8][30] = 'b'
    m.alto[6][5] = 'k'   # l'étal de fleurs de Lola
    m.alto[6][4] = 'K'
    m.alto[4][27] = 'e'
    m.alto[11][29] = 'q'
    # l'avenida del Río, un passage piéton devant la plaza, puis la gare (à gauche quand on descend la calle del Sol)
    m.rect('suelo', 0, 13, 32, 2, 'c')
    m.suelo[13][12] = m.suelo[14][12] = 'z'
    m.casas(15, 27, 'WRPRW')
    for x in (3, 9, 15, 21):
        m.alto[16][x] = 'n'
    m.alto[16][6] = m.alto[16][18] = 'b'
    for x in (1, 12):
        m.farola(x, 17)
    # le fleuve, un pont étroit, et de l'autre côté le jardin de la tour
    m.agua(0, 19, 32, 2)
    m.alto[19][8] = m.alto[20][8] = '.'
    m.suelo[19][8] = m.suelo[20][8] = '='
    m.rect('suelo', 0, 21, 32, 3, 'g')
    for x in range(0, 32, 5):
        m.suelo[22][x] = 'f'
    m.row(22, 7, 'YYY')
    m.row(23, 7, 'XoX')
    for x in (3, 13, 17, 25):
        m.alto[22][x] = 'n'
    m.alto[21][20] = m.alto[23][29] = 'u'
    # chemins de terre (portes → plaza, rive → pont), plantes, pots de fleurs, rochers, grands arbres
    # pas de bancs ni de réverbères en plus : les indices des missions s'en servent
    for x in (3, 10, 17, 29):
        m.rect('suelo', x, 3, 1, 2, 'p')
    m.rect('suelo', 8, 15, 1, 4, 'p')
    for x, y, c in [(8, 3, '9'), (13, 3, '1'), (15, 3, '2'), (20, 3, '9'), (6, 3, '1'), (22, 3, '3'), (8, 5, '9'), (15, 5, '9'), (8, 10, '9'), (15, 10, '9'), (31, 11, '4'), (26, 12, '5'), (0, 18, '2'), (6, 18, '3'), (10, 18, '1'), (14, 18, '2'), (19, 18, '3'), (22, 18, '9'), (1, 21, '5'), (11, 21, '1'), (28, 21, '7'), (23, 23, '8'), (5, 23, '6')]:
        m.alto[y][x] = c
    for x, y in [(30, 3), (19, 22)]:
        m.grande(x, y)

    m.obj('inicio', 'inicio', 12, 12)
    m.obj('florista', 'npc', 5, 7)
    m.obj('guia', 'npc', 17, 7)
    m.obj('abuelo', 'npc', 12, 4)
    m.obj('turista', 'npc', 8, 11)
    m.obj('taquillera', 'npc', 26, 16)
    m.obj('silencio-estacion', 'npc', 29, 18)
    m.obj('estacion-sevilla', 'estacion', 29, 17)
    # objets à trouver : un seul correspond à l'indice, les autres sont des leurres
    m.obj('cesta-derecha', 'objeto', 14, 8, tesela='cesta')     # a la derecha de la fuente
    m.obj('cesta-izquierda', 'objeto', 9, 7, tesela='cesta')    # a la izquierda de la fuente
    m.obj('cesta-banco', 'objeto', 3, 7, tesela='cesta')        # al lado del banco
    m.obj('plano-puerta-derecha', 'objeto', 17, 3, tesela='plano')    # delante de la puerta de la derecha
    m.obj('plano-puerta-izquierda', 'objeto', 3, 3, tesela='plano')   # delante de la puerta de la izquierda
    m.obj('plano-farola', 'objeto', 22, 11, tesela='plano')           # al lado de la farola
    m.obj('pie-torre', 'lugar', 8, 21)
    # noms des rues, affichés quand on y marche
    # à l'ouest, la route vers Valencia (5e, le quartier de Lucía)
    m.obj('familia', 'salida', 0, 14)
    m.obj('familia', 'entrada', 1, 14)
    m.obj('Camino de Valencia', 'zona', 0, 13, 2, 2)
    m.obj('Plaza de los Naranjos', 'zona', 0, 3, 24, 10)
    m.obj('Calle del Sol', 'zona', 24, 0, 2, 19)
    m.obj('Avenida del Río', 'zona', 0, 13, 24, 2)
    m.obj('Avenida del Río', 'zona', 26, 13, 6, 2)
    m.obj('Estación', 'zona', 26, 15, 6, 4)
    m.obj('Orilla del río', 'zona', 0, 15, 24, 4)
    m.obj('Puente', 'zona', 8, 19, 1, 2)
    m.obj('Jardín de la Torre', 'zona', 0, 21, 32, 3)
    return m


def cordoba():
    m = Mapa(24, 16)
    # la gare en haut à gauche, des maisons fleuries
    m.casas(0, 0, 'WRPRWVWVWVWVWVWVWVWVWVWV')
    # la calle de las Flores (horizontale) et la calle del Puente (verticale, jusqu'au fleuve)
    m.rect('suelo', 0, 3, 24, 2, 'c')
    m.rect('suelo', 11, 3, 2, 10, 'c')
    m.suelo[3][11] = m.suelo[4][11] = 'z'
    # à gauche : un patio fleuri ; à droite : un grand bâtiment aux arcs bicolores
    m.rect('suelo', 1, 6, 8, 6, 'B')
    for x, y in [(1, 6), (8, 6), (1, 11), (8, 11), (4, 8)]:
        m.alto[y][x] = 'n'
    for x, y in [(2, 6), (7, 6), (2, 11), (7, 11)]:
        m.suelo[y][x] = 'f'
    m.alto[9][6] = 'b'
    m.rect('alto', 14, 5, 9, 1, 'T')
    m.rect('alto', 14, 6, 9, 1, 't')
    m.row(7, 14, 'AAAAAAAAA')
    m.alto[10][15] = m.alto[10][21] = 'n'
    m.farola(10, 6)
    m.farola(13, 9)
    # le fleuve et le vieux pont
    m.agua(0, 13, 24, 2)
    m.alto[13][11] = m.alto[14][11] = '.'
    m.suelo[13][11] = m.suelo[14][11] = '='
    m.rect('suelo', 0, 15, 24, 1, 'g')
    # pots et fleurs du patio, plantes au bord du fleuve, un grand arbre devant les arcs
    for x, y, c in [(3, 6, '9'), (6, 6, '1'), (4, 11, '2'), (5, 11, '3'), (0, 8, '5'), (14, 8, '9'), (22, 8, '9'), (14, 12, '7'), (23, 12, '4'), (1, 12, '1'), (5, 12, '2'), (8, 12, '3'), (3, 15, '2'), (16, 15, '3'), (20, 15, '7')]:
        m.alto[y][x] = c
    m.grande(17, 10)

    m.obj('inicio', 'inicio', 2, 3)
    m.obj('estacion-cordoba', 'estacion', 2, 2)
    m.obj('vecina', 'npc', 5, 7)
    m.obj('delante-arcos', 'lugar', 18, 8)
    m.obj('puente-viejo', 'lugar', 11, 13)
    m.obj('Calle de las Flores', 'zona', 0, 3, 24, 2)
    m.obj('Calle del Puente', 'zona', 11, 5, 2, 8)
    m.obj('El patio', 'zona', 0, 5, 11, 8)
    m.obj('Los arcos', 'zona', 13, 5, 11, 8)
    m.obj('El puente', 'zona', 11, 13, 1, 2)
    return m


def granada():
    m = Mapa(24, 16, sol='g')
    # la gare en haut à gauche ; la ville en bas ; sur la colline, le palais entouré de sa muraille rouge
    m.casas(0, 0, 'WRPRWVWV')
    m.rect('suelo', 0, 3, 8, 2, 'c')
    m.rect('suelo', 2, 3, 2, 10, 'p')
    m.rect('suelo', 0, 11, 24, 2, 'c')
    m.rect('alto', 10, 0, 14, 1, 'm')
    m.rect('alto', 10, 1, 1, 9, 'M')
    m.rect('alto', 23, 1, 1, 9, 'M')
    m.rect('alto', 10, 9, 14, 1, 'M')
    m.alto[9][16] = '.'
    m.suelo[9][16] = m.suelo[10][16] = 'p'
    # dans le palais : jardins, bassins, et un patio de mosaïques avec sa fontaine
    m.rect('suelo', 11, 1, 12, 8, 'g')
    m.rect('suelo', 17, 1, 6, 6, 'B')
    m.agua(19, 2, 3, 3)
    m.agua(12, 6, 2, 2)
    for x, y in [(11, 1), (11, 4), (15, 1), (15, 4), (16, 7), (22, 8)]:
        m.alto[y][x] = 'a'
    for x, y in [(12, 2), (13, 3), (14, 2), (12, 4)]:
        m.suelo[y][x] = 'f'
    for x in (6, 14, 19):
        m.alto[10][x] = 'n'
    m.casas(13, 0, 'WVWPWVWVWVWPWVWVWVWPWVWV')
    # la colline : grands arbres, rochers, fleurs ; dans les jardins du palais, tournesols et marguerites
    for x, y in [(5, 5), (0, 8)]:
        m.grande(x, y)
    for x, y, c in [(7, 8, '1'), (8, 6, '2'), (5, 9, '3'), (8, 10, '4'), (9, 1, '5'), (8, 2, '9'), (4, 7, '7'), (13, 1, '1'), (14, 5, '3'), (16, 5, '2'), (11, 10, '4'), (21, 10, '1'), (22, 10, '2'), (0, 5, '8')]:
        m.alto[y][x] = c

    m.obj('inicio', 'inicio', 2, 3)
    m.obj('estacion-granada', 'estacion', 2, 2)
    m.obj('jardinero', 'npc', 18, 8)
    m.obj('patio-mosaicos', 'lugar', 20, 5)
    m.obj('Estación de Granada', 'zona', 0, 3, 8, 2)
    m.obj('Cuesta de la colina', 'zona', 2, 5, 2, 6)
    m.obj('Calle Real', 'zona', 0, 11, 24, 2)
    m.obj('Los jardines', 'zona', 11, 1, 6, 8)
    m.obj('El patio de los mosaicos', 'zona', 17, 1, 6, 6)
    m.obj('Los jardines', 'zona', 17, 7, 6, 2)
    m.obj('La puerta del palacio', 'zona', 16, 9, 1, 2)
    return m


def pueblo():
    """5e La familia : le village de Lucía. Sa maison et celle des grands-parents (« cerca de mi casa »),
    le collège où travaille sa mère, le restaurant de son père, le parc, et la plaza où l'on mange le dimanche."""
    m = Mapa(32, 24)
    # en haut : la maison de Lucía, celle des grands-parents, le collège (bois, panneau)
    m.casas(0, 1, 'WVWPWV')
    m.casas(0, 9, 'VWPWV')
    m.casas(0, 19, 'wwwwDwwwwww')
    m.alto[3][18] = 'i'
    for x in (0, 7, 8, 15, 16, 17, 30, 31):
        m.alto[2][x] = 'n' if x in (0, 7, 31) else '.'
    m.alto[2][15] = 'u'
    # devant les maisons : jardinet et banc des grands-parents
    m.suelo[3][10] = m.suelo[3][12] = 'f'
    m.alto[4][14] = 'b'
    # la plaza : dalles, fontaine, et la grande table du dimanche
    m.rect('suelo', 9, 8, 14, 7, 'B')
    m.agua(19, 9, 2, 2)
    m.row(11, 12, 'kKk')
    for x, y in [(9, 8), (22, 8), (9, 14), (22, 14)]:
        m.alto[y][x] = 'n'
    for x, y in [(11, 9), (20, 13)]:
        m.farola(x, y)
    m.alto[13][12] = m.alto[13][14] = 'b'
    # en bas à gauche : le restaurant de Javier et sa terrasse
    m.casas(15, 0, 'WVWPWVW')
    m.row(19, 1, 'k.K.k')
    m.alto[19][7] = 'q'
    # en bas à droite : le parc (herbe, arbres, fleurs), clôturé en haut
    m.rect('suelo', 18, 16, 14, 8, 'g')
    for x in range(18, 32):
        m.suelo[16][x] = 'f' if x % 4 == 0 else 'g'
    m.valla(16, 18, 5)
    m.valla(16, 27, 5)
    for x, y in [(19, 18), (30, 18), (24, 22), (19, 23), (30, 23)]:
        m.alto[y][x] = 'a'
    m.alto[21][27] = 'u'
    m.alto[20][21] = 'b'
    for x, y in [(3, 9), (28, 9), (8, 22)]:
        m.farola(x, y)
    m.alto[6][1] = 'e'
    # chemins de terre : des portes à la plaza, et l'allée du parc
    m.rect('suelo', 4, 3, 1, 7, 'p')
    m.rect('suelo', 11, 3, 1, 5, 'p')
    m.rect('suelo', 23, 3, 1, 8, 'p')
    m.rect('suelo', 3, 18, 6, 1, 'p')
    m.rect('suelo', 8, 12, 1, 6, 'p')
    m.rect('suelo', 23, 16, 2, 3, 'p')
    m.rect('suelo', 23, 19, 7, 1, 'p')
    # fleurs et pots le long des maisons, grands arbres dans les coins vides
    for x, y, c in [(2, 3, '1'), (6, 3, '2'), (9, 3, '9'), (13, 3, '1'), (20, 3, '9'), (26, 3, '3'), (29, 3, '2'),
                    (0, 18, '9'), (7, 16, '4'), (31, 14, '7'), (31, 7, '4')]:
        m.alto[y][x] = c
    for x, y in [(11, 17), (14, 20), (10, 21), (28, 14), (25, 7)]:
        m.grande(x, y)
    for x, y, c in [(16, 18, '6'), (13, 22, '7'), (17, 23, '8'), (12, 16, '4'), (16, 15, '5'), (18, 21, '4'), (31, 20, '5'), (26, 22, '3'), (20, 17, '2')]:
        m.alto[y][x] = c

    # Día de Muertos : l'ofrenda au nord de la plaza, ses quatre photos (deux cherchées, deux leurres), bougies et courges
    m.row(9, 14, 'OOOO')
    for x, y in [(13, 9), (18, 9), (3, 7), (5, 8), (10, 7), (12, 7), (22, 7), (24, 8), (2, 9), (6, 9), (1, 12), (5, 12), (25, 10), (29, 10), (26, 13), (30, 13),
                 (22, 20), (26, 21), (7, 14), (9, 17)]:
        m.alto[y][x] = 'J'
    for x, y in [(7, 5), (17, 4), (14, 17), (22, 16), (31, 4), (24, 14)]:
        if m.alto[y][x] == '.':
            m.alto[y][x] = 'Q'
    # le premier est un leurre : dans un ancien code de sauvegarde, sa place était celle du Silencio
    for x, n in [(15, 'gafas'), (16, 'trenzas'), (17, 'barba'), (18, 'bigote')]:
        m.obj(f'retrato-{n}', 'objeto', x, 10, tesela=f'retrato-{n}')

    m.obj('inicio', 'inicio', 5, 5)
    m.obj('lucia', 'npc', 4, 4)
    m.obj('silencio-mesa', 'npc', 13, 10)
    # la mère et ses sosies, devant le collège
    m.obj('carmen', 'npc', 27, 5)
    m.obj('elena', 'npc', 21, 5)
    m.obj('marta', 'npc', 24, 6)
    # le père et ses sosies, devant le restaurant
    m.obj('javier', 'npc', 2, 21)
    m.obj('luis', 'npc', 6, 18)
    m.obj('miguel', 'npc', 4, 21)
    # dans le parc : les frères et sœurs, le chien, les sosies
    m.obj('pablo', 'npc', 28, 20)
    m.obj('diego', 'npc', 22, 18)
    m.obj('hugo', 'npc', 25, 18)
    m.obj('sara', 'npc', 21, 22)
    m.obj('toby', 'npc', 22, 22)
    m.obj('ines', 'npc', 27, 23)
    m.obj('nuria', 'npc', 25, 21)
    # devant la maison des grands-parents
    m.obj('antonio', 'npc', 13, 4)
    m.obj('ramon', 'npc', 10, 5)
    m.obj('rosa', 'npc', 16, 6)
    m.obj('pilar', 'npc', 8, 6)
    m.obj('mercedes', 'npc', 12, 6)
    # à l'ouest, le chemin du collège (5e Presentarse) ; à l'est, la route de Sevilla (4e)
    # deux chemins de terre partent de la plaza jusqu'au bord de la carte
    m.rect('suelo', 0, 10, 9, 2, 'p')
    m.rect('suelo', 23, 11, 9, 2, 'p')
    m.obj('presentarse', 'salida', 0, 10)
    m.obj('presentarse', 'entrada', 1, 10)
    m.obj('sevilla', 'salida', 31, 11)
    m.obj('sevilla', 'entrada', 30, 11)
    m.obj('Camino del colegio', 'zona', 0, 10, 9, 2)
    m.obj('Camino de Sevilla', 'zona', 23, 11, 9, 2)
    m.obj('Casa de Lucía', 'zona', 0, 3, 8, 4)
    m.obj('Casa de los abuelos', 'zona', 8, 3, 10, 4)
    m.obj('El colegio', 'zona', 18, 3, 14, 4)
    m.obj('La plaza', 'zona', 9, 8, 14, 7)
    m.obj('El restaurante', 'zona', 0, 15, 9, 9)
    m.obj('El parque', 'zona', 18, 16, 14, 8)
    return m


def colegio():
    """5e Presentarse : le collège le jour de la rentrée. Le bâtiment et sa porte, la cour (patio),
    le jardin du concierge, la salle de musique, et le portail par lequel on arrive."""
    m = Mapa(30, 22)
    # en haut : le bâtiment principal (porte au milieu) et son panneau
    m.casas(0, 6, 'WVWVWVWPWVWVWVWVW')
    m.alto[3][13] = 'i'
    for x in (1, 4, 25, 28):
        m.alto[2][x] = 'n'
    # la cour : grandes dalles, bancs, arbres aux coins, réverbères
    m.rect('suelo', 6, 5, 18, 9, 'B')
    for x, y in [(6, 5), (23, 5), (6, 13), (23, 13)]:
        m.alto[y][x] = 'a'
    m.row(9, 9, 'b.......b')
    for x, y in [(10, 6), (20, 12)]:
        m.farola(x, y)
    m.alto[12][8] = 'q'
    # à gauche : le jardin du concierge (herbe, fleurs, arbustes)
    m.rect('suelo', 0, 12, 6, 7, 'g')
    for x, y in [(0, 12), (2, 13), (4, 15), (1, 17), (5, 18)]:
        m.suelo[y][x] = 'f'
    m.alto[11][0] = m.alto[11][5] = 'u'
    m.alto[14][0] = 'a'
    m.alto[18][3] = 'b'
    # à droite : la salle de musique
    m.casas(7, 25, 'WVPVW')
    m.alto[11][24] = 'i'
    m.rect('suelo', 24, 15, 6, 4, 'g')
    m.alto[17][28] = 'a'
    m.alto[16][25] = 'b'
    # en bas : la grille et le portail, la rue
    m.valla(19, 0, 13)
    m.valla(19, 17, 13)
    # chemin du portail à la cour, plantes et grands arbres
    m.rect('suelo', 14, 14, 2, 5, 'p')
    for x, y, c in [(2, 3, '9'), (11, 3, '1'), (16, 3, '1'), (23, 3, '9'), (3, 16, '3'), (5, 13, '2'), (0, 16, '4'), (29, 15, '5'),
                    (7, 15, '4'), (22, 17, '7'), (10, 17, '6'), (29, 10, '9')]:
        m.alto[y][x] = c
    for x, y in [(1, 6), (26, 4), (19, 15)]:
        m.grande(x, y)
    m.rect('suelo', 0, 20, 30, 2, 'c')
    for x in range(1, 30, 4):
        m.suelo[21][x] = '-'
    m.alto[18][12] = 'e'

    m.obj('inicio', 'inicio', 14, 17)
    m.obj('sara', 'npc', 17, 16)
    m.obj('profesora', 'npc', 14, 4)
    m.obj('silencio-patio', 'npc', 15, 9)
    # dans la cour : le premier absent et ceux qu'on prend pour lui
    m.obj('hugo', 'npc', 21, 7)
    m.obj('luis', 'npc', 8, 7)
    m.obj('pablo', 'npc', 18, 11)
    # dans le jardin : l'élève triste et ses camarades
    m.obj('nina', 'npc', 1, 15)
    m.obj('ines', 'npc', 3, 12)
    m.obj('nuria', 'npc', 4, 17)
    m.obj('conserje', 'npc', 2, 18)
    # devant la salle de musique
    m.obj('musica', 'npc', 27, 11)
    m.obj('diego', 'npc', 26, 17)
    # dans la rue, vers l'est : le quartier de Lucía (5e La familia)
    m.obj('familia', 'salida', 29, 20)
    m.obj('familia', 'entrada', 28, 20)
    m.obj('Camino del barrio de Lucía', 'zona', 24, 20, 6, 2)
    m.obj('El colegio', 'zona', 0, 3, 30, 2)
    m.obj('El patio', 'zona', 6, 5, 18, 9)
    m.obj('El jardín', 'zona', 0, 11, 6, 8)
    m.obj('La clase de música', 'zona', 24, 10, 6, 9)
    m.obj('La entrada', 'zona', 6, 14, 18, 6)
    return m


def main():
    for nivel, sec, name, make in [('4e', 'sevilla', 'sevilla', sevilla), ('4e', 'sevilla', 'cordoba', cordoba), ('4e', 'sevilla', 'granada', granada), ('5e', 'familia', 'pueblo', pueblo), ('5e', 'presentarse', 'colegio', colegio)]:
        OUT = CONTENT / nivel / sec / 'mapas'
        OUT.mkdir(parents=True, exist_ok=True)
        m = make()
        m.semis(len(name), 'sgG')
        for o in m.objs:
            if o['type'] == 'npc':
                ch = m.alto[o['y'] // 16][o['x'] // 16]
                assert ch == '.' or CODE.get(ch) in LIBRE, f"{name} : « {o['name']} » est posé sur un décor qui bloque ({ch})"
        (OUT / f'{name}.tmj').write_text(json.dumps(m.tmj(), ensure_ascii=False, indent=1) + '\n')
        print(f'mapas/{name}.tmj', f'{m.w} × {m.h}', f'{len(m.objs)} objets')


if __name__ == '__main__':
    main()
