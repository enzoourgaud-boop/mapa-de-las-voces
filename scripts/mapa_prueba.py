"""
Carte de test de l'étape 0 : une petite plaza andalouse inventée.
Produit content/4e/sevilla/mapa.tmj, au format de Tiled (on peut l'ouvrir et la modifier dans Tiled).
Attention : relancer ce script écrase les modifications faites dans Tiled.

Relancer :  python3 scripts/mapa_prueba.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'content' / '4e' / 'sevilla' / 'mapa.tmj'

TILES = ['adoquin', 'cesped', 'calle', 'pared', 'tejado', 'puerta', 'ventana', 'agua', 'piedra', 'naranjo', 'banco', 'azulejo', 'farola', 'cesta', 'plano']
GID = {n: i + 1 for i, n in enumerate(TILES)}
BLOQUEA = {'pared', 'tejado', 'puerta', 'ventana', 'agua', 'piedra', 'naranjo', 'banco', 'farola'}

# sol : s pavés · g herbe · c rue · a azulejos
SUELO = [
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'ssggssssaaaaaaaassssggss',
    'ssggssssaaaaaaaassssggss',
    'ssssssssaaaaaaaassssssss',
    'ssssssssaaaaaaaassssssss',
    'ssggssssaaaaaaaassssggss',
    'ssggssssaaaaaaaassssggss',
    'ssssssssssssssssssssssss',
    'ssssssssssssssssssssssss',
    'cccccccccccccccccccccccc',
    'cccccccccccccccccccccccc',
    'ssssssssssssssssssssssss',
]
# dessus : T toit · W mur · V fenêtre · P porte · n oranger · b banc · L réverbère · d margelle · ~ eau
ALTO = [
    'TTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTTTTTTTTT',
    'WVWPWVWVWVPWWVWVWPWVWVWV',
    '........................',
    '.L....n.........n....L..',
    '..n.................n...',
    '..........dddd..........',
    '..b.......d~~d.......b..',
    '..........d~~d..........',
    '..........dddd..........',
    '..n.................n...',
    '.L....n.........n....L..',
    '........................',
    '........................',
    '........................',
    'TTTTTTTTTTTTTTTTTTTTTTTT',
]
CODE = {'s': 'adoquin', 'g': 'cesped', 'c': 'calle', 'a': 'azulejo', 'T': 'tejado', 'W': 'pared', 'V': 'ventana',
        'P': 'puerta', 'n': 'naranjo', 'b': 'banco', 'L': 'farola', 'd': 'piedra', '~': 'agua'}

# personnages et point de départ (colonne, ligne) ; « id » renvoie à quartier.json
OBJETOS = [
    ('inicio', 'inicio', 12, 12),
    ('florista', 'npc', 5, 7),
    ('guia', 'npc', 17, 7),
    ('abuelo', 'npc', 12, 4),
]
# objets à trouver (« tesela » = dessin) : un seul correspond à l'indice en espagnol, les autres sont des leurres
COSAS = [
    ('cesta-derecha', 'cesta', 14, 8),   # a la derecha de la fuente
    ('cesta-izquierda', 'cesta', 9, 7),  # a la izquierda de la fuente
    ('cesta-banco', 'cesta', 3, 7),      # al lado del banco
    ('plano-puerta-derecha', 'plano', 17, 3),   # delante de la puerta de la derecha
    ('plano-puerta-izquierda', 'plano', 3, 3),  # delante de la puerta de la izquierda
    ('plano-farola', 'plano', 22, 11),          # al lado de la farola
]


def layer(i, name, grid):
    assert len(grid) == len(SUELO) and all(len(r) == len(SUELO[0]) for r in grid), name
    return {'type': 'tilelayer', 'id': i, 'name': name, 'width': len(grid[0]), 'height': len(grid), 'x': 0, 'y': 0,
            'opacity': 1, 'visible': True, 'data': [GID[CODE[ch]] if ch != '.' else 0 for row in grid for ch in row]}


def main():
    w, h = len(SUELO[0]), len(SUELO)
    objs = [{'id': k + 1, 'name': n, 'type': t, 'x': x * 16, 'y': y * 16, 'width': 16, 'height': 16, 'rotation': 0, 'visible': True}
            for k, (n, t, x, y) in enumerate(OBJETOS)]
    objs += [{'id': len(objs) + k + 1, 'name': n, 'type': 'objeto', 'x': x * 16, 'y': y * 16, 'width': 16, 'height': 16, 'rotation': 0, 'visible': True,
              'properties': [{'name': 'tesela', 'type': 'string', 'value': t}]} for k, (n, t, x, y) in enumerate(COSAS)]
    tmj = {
        'type': 'map', 'version': '1.10', 'tiledversion': '1.11.0', 'orientation': 'orthogonal', 'renderorder': 'right-down',
        'width': w, 'height': h, 'tilewidth': 16, 'tileheight': 16, 'infinite': False,
        'nextlayerid': 4, 'nextobjectid': len(objs) + 1,
        'layers': [layer(1, 'suelo', SUELO), layer(2, 'alto', ALTO),
                   {'type': 'objectgroup', 'id': 3, 'name': 'objetos', 'draworder': 'topdown', 'x': 0, 'y': 0, 'opacity': 1, 'visible': True, 'objects': objs}],
        'tilesets': [{
            'firstgid': 1, 'name': 'teselas', 'image': '../../../public/graficos/teselas.png',
            'imagewidth': 16 * len(TILES), 'imageheight': 16, 'tilewidth': 16, 'tileheight': 16, 'tilecount': len(TILES), 'columns': len(TILES),
            'margin': 0, 'spacing': 0,
            'tiles': [{'id': GID[n] - 1, 'type': n, 'properties': [{'name': 'bloquea', 'type': 'bool', 'value': True}]} for n in TILES if n in BLOQUEA],
        }],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(tmj, ensure_ascii=False, indent=1) + '\n')
    print(OUT.relative_to(ROOT), f'{w} × {h}')


if __name__ == '__main__':
    main()
