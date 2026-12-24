"""Enregistre les phrases des questions d'écoute (public/voces/<phrase>.mp3) et les répliques des habitants (public/voces/<voix>/<phrase>.mp3).

    pip install "sherpa-onnx<2" numpy        (la version 2 ne sait plus prononcer un texte)
    python3 scripts/voces.py <dossier vits-piper-es_ES-sharvard-medium> <dossier sherpa-onnx-whisper-small> [1/2]

Le dernier argument partage le travail : 1/2 dans un terminal, 2/2 dans un autre.
Plusieurs prises par phrase : on garde celle que la reconnaissance vocale (Whisper) comprend le mieux.
Seules les phrases qui n'ont pas encore de fichier sont enregistrées ; efface un fichier pour le refaire.
Les deux dossiers : github.com/k2-fsa/sherpa-onnx, versions « tts-models » et « asr-models ».
"""
import json, re, subprocess, sys, unicodedata
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np
import sherpa_onnx as so

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / 'public' / 'voces'
PAUSA = 0.25  # secondes ajoutées entre deux lettres d'un mot épelé
TOMAS = 40
TOMAS_DICHO = 6
# Whisper écrit les nombres en chiffres
DECENAS = {30: 'treinta', 40: 'cuarenta', 50: 'cincuenta', 60: 'sesenta', 70: 'setenta', 80: 'ochenta', 90: 'noventa'}
CIFRAS = dict(enumerate('cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split()))
CIFRAS |= {d + u: t + (f' y {CIFRAS[u]}' if u else '') for d, t in DECENAS.items() for u in range(10)} | {100: 'cien'}

# lettres dont le nom ne commence pas par elles-mêmes
LETRAS = {'hache': 'h', 'efe': 'f', 'ele': 'l', 'eme': 'm', 'ene': 'n', 'eñe': 'ñ', 'erre': 'r', 'ese': 's', 'equis': 'x'}

# voix des habitants : locuteur du modèle (0 homme, 1 femme), hauteur, vitesse
VOCES = {'hombre': (0, 1, 0.9), 'mujer': (1, 1, 0.9), 'abuelo': (0, 0.9, 0.8), 'abuela': (1, 0.9, 0.8),
         'chico': (1, 0.85, 0.92), 'chica': (1, 1.1, 0.92), 'nina': (1, 1.24, 0.92), 'silencio': (0, 0.78, 0.8)}


def nombre(texto):
    """Même règle que `archivo` dans src/ui/speech.ts."""
    t = unicodedata.normalize('NFD', texto.lower())
    return re.sub(r'[^a-z0-9]+', '-', re.sub(r'[\u0300-\u036f]', '', t)).strip('-')


def oido_exacto(texto):
    """Avec les accents : « cruzá » n'est pas « cruza »."""
    return re.sub(r'\W', '', texto.lower())


def letras(x, sr):
    """Coupe un mot épelé à chaque silence."""
    fuerte = np.flatnonzero(np.abs(x) > 0.02)
    return np.split(x, [(fuerte[i] + fuerte[i + 1]) // 2 for i in np.flatnonzero(np.diff(fuerte) > sr * 0.07)])


def pronunciable(es):
    """Ce que la voix doit lire : sans guillemets, lettres épelées séparées par des virgules, sans « Mmm… » ni « Shhh… »."""
    t = re.sub(r'[«»]', '', es).replace(' – ', ', ').replace('Karol G', 'Karol Ge')
    return re.sub(r'^(Mmm|Shhh|Hmm)…\s*', '', t)


def chis(sr):
    """« Shhh… » : un souffle, que la voix de synthèse ne sait pas faire."""
    n = int(sr * 0.9)
    e = np.fft.rfft(np.random.default_rng(1).standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / sr)
    x = np.fft.irfft(e * np.exp(-((f - 3800) / 1500) ** 2), n) * np.sin(np.pi * np.arange(n) / n) ** 0.6
    return (x * 0.07 / np.sqrt(np.mean(x ** 2))).astype('f')


def main(voz, oido, parte='1/1'):
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=2, vits=so.OfflineTtsVitsModelConfig(
        model=str(next(Path(voz).glob('*.onnx'))), tokens=f'{voz}/tokens.txt', data_dir=f'{voz}/espeak-ng-data'))))
    asr = so.OfflineRecognizer.from_whisper(f'{oido}/small-encoder.int8.onnx', f'{oido}/small-decoder.int8.onnx',
                                            f'{oido}/small-tokens.txt', language='es', num_threads=2)

    def toma(texto, deletreo, k, quien='hombre'):
        sid, tono, vel = VOCES[quien]
        if deletreo:
            texto = 'ele, ' + texto  # lettre d'amorce, coupée ensuite : sans elle, un P initial sonne comme un B
        a = tts.generate(texto if texto[-1] in '.?!…' else texto + '.', sid=sid, speed=(0.6 - 0.01 * (k % 20) if deletreo else vel) / tono)
        x, sr = np.array(a.samples, 'f'), a.sample_rate
        if tono != 1:  # lu plus vite, donc plus aigu : la durée reste la même
            x = np.interp(np.arange(0, len(x) - 1, tono), np.arange(len(x)), x).astype('f')
        if deletreo:
            trozos = letras(x, sr)
            if len(trozos) != len(texto.split(', ')):
                return None  # deux lettres collées
            hueco = np.zeros(int(sr * PAUSA), 'f')
            x = np.concatenate([y for t in trozos[1:] for y in (t, hueco)][:-1])
        fuerte = np.flatnonzero(np.abs(x) > 0.01)
        x = x[max(0, fuerte[0] - sr // 25):fuerte[-1] + sr // 25]
        x = x * 0.12 / np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2))  # même volume partout
        return np.concatenate([np.zeros(sr // 10, 'f'), np.clip(x, -0.89, 0.89), np.zeros(sr // 5, 'f')]), sr

    def oir(x, sr):
        s = asr.create_stream()
        s.accept_waveform(sr, np.concatenate([np.zeros(sr // 2, 'f'), x, np.zeros(sr // 2, 'f')]))
        asr.decode_stream(s)
        return re.sub(r'\d+', lambda m: CIFRAS.get(int(m[0])) or ' '.join(CIFRAS[int(c)] for c in m[0]), s.result.text.strip())

    def mejor_toma(texto, deletreo, meta, tomas, quien='hombre'):
        mejor = (-1, '', None, 0)
        for k in range(tomas):
            t = toma(texto, deletreo, k, quien)
            if not t:
                continue
            oido_ = oir(*t)
            nota = SequenceMatcher(None, meta, oido_exacto(oido_)).ratio()
            mejor = max(mejor, (nota, oido_, *t), key=lambda m: m[0])
            if nota == 1:
                break
        return mejor

    def con_deletreo(es, quien):
        """« Me llamo Pablo: pe – a – be – ele – o. Tengo… » : les lettres sont dites à part, lentement et bien séparées."""
        antes, nombre_, despues = re.fullmatch(r'(.*: )(\w+(?: – \w+)+)(\..*)', es).groups()
        meta = ''.join(LETRAS.get(n, n[0]) for n in nombre_.split(' – '))
        a, z = (mejor_toma(pronunciable(t).strip(' :.'), False, oido_exacto(pronunciable(t)), TOMAS_DICHO, quien) for t in (antes, despues))
        meta = oido_exacto(pronunciable(antes)) + meta + oido_exacto(despues)
        mejor = (-1, '', None, 0)
        for k in range(TOMAS):
            t = toma(nombre_.replace(' – ', ', '), True, k, quien)
            if not t:
                continue
            x, sr = np.concatenate([a[2], t[0], z[2]]), t[1]
            # écoutées dans la réplique entière et à trois moments : P et B se confondent facilement
            oidos = [oir(np.concatenate([np.zeros(int(sr * p), 'f'), x]), sr) for p in (0, 0.3, 0.7)]
            nota = sum(SequenceMatcher(None, meta, oido_exacto(o)).ratio() for o in oidos) / 3
            mejor = max(mejor, (nota, ' | '.join(oidos), x, sr), key=lambda m: m[0])
            if nota == 1:
                break
        if mejor[2] is None:
            sys.exit(f'lettres jamais séparées : {es}')
        return mejor

    def guardar(mp3, x, sr, calidad):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-',
                        '-b:a', calidad, '-map_metadata', '-1', str(mp3)], input=x.astype('<f4').tobytes(), check=True)

    parte, partes = map(int, parte.split('/'))
    lista = subprocess.run(['npx', 'tsx', 'scripts/dichos.ts'], cwd=RAIZ, capture_output=True, text=True, check=True).stdout
    dichos = sorted({d['mp3']: d for d in json.loads(lista)}.items())
    for mp3, d in dichos[parte - 1::partes]:
        mp3 = SALIDA / mp3
        if mp3.exists():
            continue
        texto = pronunciable(d['es'])
        if ' – ' in d['es']:
            nota, oido_, x, sr = con_deletreo(d['es'], d['voz'])
        elif texto:
            nota, oido_, x, sr = mejor_toma(texto, False, oido_exacto(texto), TOMAS_DICHO if len(texto.split()) > 3 else TOMAS // 2, d['voz'])  # un mot seul est plus difficile à bien dire
        else:
            nota, oido_, x, sr = 1, '', np.zeros(0, 'f'), 22050
        if d['es'].startswith('Shhh'):
            x = np.concatenate([chis(sr), x])
        mp3.parent.mkdir(parents=True, exist_ok=True)
        guardar(mp3, x, sr, '32k')
        print(f"{nota:.0%}  {d['voz']} : {d['es']}  →  entendu : {oido_}  ({len(x) / sr:.1f} s)", flush=True)
    if parte != 1:
        return
    SALIDA.mkdir(parents=True, exist_ok=True)
    for f in sorted((RAIZ / 'content').glob('*/*/questions.json')):
        for q in json.loads(f.read_text('utf8')):
            texto = q.get('say') or q['answer'] if q['type'] == 'ecoute' else ''
            mp3 = SALIDA / f'{nombre(texto)}.mp3'
            if not texto or mp3.exists():
                continue
            deletreo = 'abecedario' in q['notions']
            meta = oido_exacto(q['answer'] if deletreo else texto)
            nota, oido_, x, sr = mejor_toma(texto, deletreo, meta, TOMAS)
            if x is None:
                sys.exit(f'lettres jamais séparées : {texto}')
            guardar(mp3, x, sr, '48k')
            print(f'{nota:.0%}  {texto}  →  entendu : {oido_}  ({len(x) / sr:.1f} s)', flush=True)


if __name__ == '__main__':
    main(*sys.argv[1:4])
