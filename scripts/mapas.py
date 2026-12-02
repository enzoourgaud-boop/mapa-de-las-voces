"""
Cartes du quartier 4e Sevilla : Sevilla, Córdoba, Granada (lieux inventés, qui évoquent sans reproduire).
Produit content/4e/sevilla/mapas/<carte>.tmj, au format de Tiled (on peut les ouvrir et les modifier dans Tiled).
Attention : relancer ce script écrase les modifications faites dans Tiled.

Relancer :  python3 scripts/mapas.py
"""
import json
from pathlib import Path

from dibujar import TILE_ORDER

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'content' / '4e' / 'sevilla' / 'mapas'
GID = {n: i + 1 for i, n in enumerate(TILE_ORDER)}
BLOQUEA = {'pared', 'tejado', 'puerta', 'ventana', 'agua', 'piedra', 'naranjo', 'banco', 'farola', 'torre', 'reloj', 'arco', 'muralla'}
CODE = {'s': 'adoquin', 'g': 'cesped', 'c': 'calle', 'a': 'azulejo', 'T': 'tejado', 'W': 'pared', 'V': 'ventana', 'P': 'puerta',
        'n': 'naranjo', 'b': 'banco', 'L': 'farola', 'd': 'piedra', '~': 'agua', '=': 'puente', 't': 'torre', 'R': 'reloj',
        'A': 'arco', 'M': 'muralla'}


class Mapa:
    def __init__(self, w, h, sol='s'):
        self.w, self.h = w, h
        self.suelo = [[sol] * w for _ in range(h)]
        self.alto = [['.'] * w for _ in range(h)]
        self.objs = []

    def rect(self, layer, x, y, w, h, ch):
        grid = self.suelo if layer == 'suelo' else self.alto
        for j in range(y, y + h):
            for i in range(x, x + w):
                grid[j][i] = ch

    def row(self, y, x, text):
        """Pose une rangée de l'étage du dessus ; « . » laisse la case libre."""
        for i, ch in enumerate(text):
            if ch != '.':
                self.alto[y][x + i] = ch

    def obj(self, name, type_, x, y, w=1, h=1, **props):
        o = {'name': name, 'type': type_, 'x': x * 16, 'y': y * 16, 'width': w * 16, 'height': h * 16, 'rotation': 0, 'visible': True}
        if props:
            o['properties'] = [{'name': k, 'type': 'string', 'value': v} for k, v in props.items()]
        self.objs.append(o)

    def tmj(self):
        layer = lambda i, name, g: {'type': 'tilelayer', 'id': i, 'name': name, 'width': self.w, 'height': self.h, 'x': 0, 'y': 0, 'opacity': 1, 'visible': True,
                                     'data': [GID[CODE[ch]] if ch != '.' else 0 for row in g for ch in row]}
        objs = [{'id': k + 1, **o} for k, o in enumerate(self.objs)]
        return {
            'type': 'map', 'version': '1.10', 'tiledversion': '1.11.0', 'orientation': 'orthogonal', 'renderorder': 'right-down',
            'width': self.w, 'height': self.h, 'tilewidth': 16, 'tileheight': 16, 'infinite': False, 'nextlayerid': 4, 'nextobjectid': len(objs) + 1,
            'layers': [layer(1, 'suelo', self.suelo), layer(2, 'alto', self.alto),
                       {'type': 'objectgroup', 'id': 3, 'name': 'objetos', 'draworder': 'topdown', 'x': 0, 'y': 0, 'opacity': 1, 'visible': True, 'objects': objs}],
            'tilesets': [{'firstgid': 1, 'name': 'teselas', 'image': '../../../../public/graficos/teselas.png', 'imagewidth': 16 * len(TILE_ORDER), 'imageheight': 16,
                          'tilewidth': 16, 'tileheight': 16, 'tilecount': len(TILE_ORDER), 'columns': len(TILE_ORDER), 'margin': 0, 'spacing': 0,
                          'tiles': [{'id': GID[n] - 1, 'type': n, 'properties': [{'name': 'bloquea', 'type': 'bool', 'value': True}]} for n in TILE_ORDER if n in BLOQUEA]}],
        }


def sevilla():
    m = Mapa(32, 24)
    # maisons du haut ; la calle del Sol (colonnes 24-25) descend du nord jusqu'au fleuve
    m.rect('alto', 0, 0, 24, 2, 'T')
    m.rect('alto', 26, 0, 6, 2, 'T')
    m.row(2, 0, 'WVWPWVWVWVPWWVWVWPWVWVWV..WVWPWV')
    m.rect('suelo', 24, 0, 2, 19, 'c')
    # la plaza de los Naranjos : fontaine au centre, azulejos, orangers, bancs, réverbères
    m.rect('suelo', 8, 5, 8, 6, 'a')
    for x, y in [(2, 5), (2, 6), (3, 6), (2, 9), (2, 10), (3, 9), (20, 5), (20, 6), (21, 6), (20, 9), (20, 10), (21, 9)]:
        m.suelo[y][x] = 'g'
    m.rect('alto', 10, 6, 4, 4, 'd')
    m.rect('alto', 11, 7, 2, 2, '~')
    for x, y in [(6, 4), (16, 4), (2, 5), (20, 5), (2, 10), (20, 10), (6, 11), (16, 11), (28, 5), (28, 10)]:
        m.alto[y][x] = 'n'
    for x, y in [(1, 4), (21, 4), (1, 11), (21, 11), (27, 7)]:
        m.alto[y][x] = 'L'
    m.alto[7][2] = m.alto[7][21] = m.alto[8][30] = 'b'
    # l'avenida del Río, puis la gare (à gauche quand on descend la calle del Sol)
    m.rect('suelo', 0, 13, 32, 2, 'c')
    m.rect('alto', 27, 15, 5, 2, 'T')
    m.row(17, 27, 'WRPRW')
    for x in (3, 9, 15, 21):
        m.alto[16][x] = 'n'
    m.alto[16][6] = m.alto[16][18] = 'b'
    # le fleuve, un pont étroit, et de l'autre côté le jardin de la tour
    m.rect('alto', 0, 19, 32, 2, '~')
    m.alto[19][8] = m.alto[20][8] = '.'
    m.suelo[19][8] = m.suelo[20][8] = '='
    m.rect('suelo', 0, 21, 32, 3, 'g')
    m.rect('alto', 7, 22, 3, 2, 't')
    for x in (3, 13, 17, 25):
        m.alto[22][x] = 'n'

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
    m.rect('alto', 0, 0, 24, 2, 'T')
    m.row(2, 0, 'WRPRWVWVWVWVWVWVWVWVWVWV')
    # la calle de las Flores (horizontale) et la calle del Puente (verticale, jusqu'au fleuve)
    m.rect('suelo', 0, 3, 24, 2, 'c')
    m.rect('suelo', 11, 3, 2, 10, 'c')
    # à gauche : un patio fleuri ; à droite : un grand bâtiment aux arcs bicolores
    m.rect('suelo', 1, 6, 8, 6, 'a')
    for x, y in [(1, 6), (8, 6), (1, 11), (8, 11), (4, 8)]:
        m.alto[y][x] = 'n'
    m.alto[9][6] = 'b'
    m.rect('alto', 14, 5, 9, 2, 'T')
    m.row(7, 14, 'AAAAAAAAA')
    m.alto[10][15] = m.alto[10][21] = 'n'
    # le fleuve et le vieux pont
    m.rect('alto', 0, 13, 24, 2, '~')
    m.alto[13][11] = m.alto[14][11] = '.'
    m.suelo[13][11] = m.suelo[14][11] = '='
    m.rect('suelo', 0, 15, 24, 1, 'g')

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
    m = Mapa(24, 16)
    # la gare en haut à gauche ; la ville en bas ; sur la colline, le palais entouré de sa muraille
    m.rect('alto', 0, 0, 8, 2, 'T')
    m.row(2, 0, 'WRPRWVWV')
    m.rect('suelo', 0, 3, 8, 2, 'c')
    m.rect('suelo', 2, 3, 2, 10, 'c')
    m.rect('suelo', 0, 11, 24, 2, 'c')
    # la muraille : une seule porte, en bas
    m.rect('alto', 10, 0, 14, 1, 'M')
    m.rect('alto', 10, 0, 1, 10, 'M')
    m.rect('alto', 23, 0, 1, 10, 'M')
    m.rect('alto', 10, 9, 14, 1, 'M')
    m.alto[9][16] = '.'
    m.suelo[9][16] = m.suelo[10][16] = 'c'
    # dans le palais : jardins, fontaines, et un patio de mosaïques avec sa fontaine
    m.rect('suelo', 11, 1, 12, 8, 'g')
    m.rect('suelo', 17, 1, 6, 6, 'a')
    m.rect('alto', 19, 2, 3, 3, 'd')
    m.alto[3][20] = '~'
    m.rect('alto', 12, 6, 2, 2, 'd')
    m.alto[6][12] = '~'
    for x, y in [(11, 1), (11, 4), (15, 1), (15, 4), (16, 7), (22, 8)]:
        m.alto[y][x] = 'n'
    for x in (6, 14, 19):
        m.alto[13][x] = 'n'
    m.rect('alto', 0, 14, 24, 2, 'T')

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


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, make in [('sevilla', sevilla), ('cordoba', cordoba), ('granada', granada)]:
        m = make()
        (OUT / f'{name}.tmj').write_text(json.dumps(m.tmj(), ensure_ascii=False, indent=1) + '\n')
        print(f'mapas/{name}.tmj', f'{m.w} × {m.h}', f'{len(m.objs)} objets')


if __name__ == '__main__':
    main()
