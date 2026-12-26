"""Mardala strokes for the Odissi talas, cut from Sibasankar Satapathy's "Demonstration of Different
Individual Sounds in Odissi Mardala" (https://www.youtube.com/watch?v=HfApANmK3a0), used with permission.
  python make_mardala.py recording.wav public/sounds/mardala      (needs numpy, scipy and ffmpeg)
recording.wav is the recording as 44.1 kHz mono 16-bit.

It was recorded in a room, with talking between the strokes. So each stroke keeps its hit whole for a
moment, and after that only the notes the drum itself rings at, each of which may only die away: a voice
or room noise between the notes, or swelling up under them, is left out. Nothing is made up. The tone is then
evened out: less of the room's boxiness, a fuller bass and a clearer hit."""
import os, subprocess, sys, wave
import numpy as np
from scipy.ndimage import uniform_filter
from scipy.signal import butter, istft, lfilter, sosfiltfilt, stft

SRC, OUT = sys.argv[1], sys.argv[2]
SR, N, HOP, PRE = 44100, 2048, 256, .10
w = wave.open(SRC)
assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (SR, 1, 2), "44.1 kHz mono 16-bit, please"
rec = sosfiltfilt(butter(2, 48, 'hp', fs=SR, output='sos'), np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768)

# stroke: when it is struck, how long to keep, when the hit starts and ends giving way to the ringing,
# when someone starts talking over it, and whether it rings (all in seconds)
STROKES = {
    'dha': (185.055, 1.1, .09, .30, None, True),   # both hands
    'na': (69.300, 1.1, .05, .22, .50, True),      # right: open ring
    'ta': (94.520, 1.1, .05, .22, None, True),     # right: the sharp "chanti"
    'thi': (83.320, 1.2, .05, .20, None, True),    # right: long soft tone
    'ti': (77.010, .40, .12, .34, None, False),    # right: closed
    'ge': (119.530, 1.0, .09, .30, None, True),    # left: open bass
    'ka': (125.700, .30, .07, .24, None, False),   # left: closed
}

# How loud each is, in dB: both hands fullest, the closed strokes lighter, as they are played.
LOUD = {'dha': -13, 'dhin': -13.5, 'ge': -14, 'na': -15, 'ta': -15, 'thi': -15.5, 'ti': -17, 'ka': -17}

def eq(x, kind, freq, db, q=.8):
    """One band of tone control (the usual audio-cookbook filters)."""
    A, w0 = 10 ** (db / 40), 2 * np.pi * freq / SR
    c, al = np.cos(w0), np.sin(w0) / (2 * q)
    if kind == 'peak':
        b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    else:  # high shelf
        r = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)]
        a = [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x)

def tone(name, x):
    if name in ('dha', 'ge', 'ka'):
        x = eq(x, 'peak', 90, 3)
    return eq(eq(x, 'peak', 480, -2.5, 1), 'shelf', 2200, 5)

def level(x, db=-14):
    x = x / (np.sqrt((x[:int(.12 * SR)] ** 2).mean()) + 1e-9) * 10 ** (db / 20)
    ceil = 10 ** (-1.5 / 20)
    return ceil * np.tanh(x / ceil)

def spectrum(x):
    return stft(x, SR, nperseg=N, noverlap=N - HOP)[2]

def cut(on, length, hit, hit_end, voice, rings):
    noise = np.sqrt((abs(spectrum(rec[int((on - .40) * SR):int((on - .03) * SR)])) ** 2).mean(1))[:, None]
    x = rec[int((on - PRE) * SR):int((on + length) * SR)]
    Z = spectrum(x)
    mag, t = abs(Z), np.arange(Z.shape[1]) * HOP / SR - PRE
    # the hit, less the room noise; the gain is smoothed so that it can't chirp
    gain = uniform_filter(np.clip(1 - 1.5 * noise ** 2 / (uniform_filter(mag ** 2, 5) + 1e-15), 0, 1), (5, 3))
    gain[:, (t > -.012) & (t < .035)] = 1    # the strike itself is far louder than the room: keep all of it
    gain = gain * np.clip((hit_end - t) / (hit_end - hit), 0, 1) ** 2
    if rings:
        body = np.sqrt((mag[:, (t > .08) & (t < .45)] ** 2).mean(1))
        for i in range(3, int(1300 / SR * N)):
            if body[i] < body[i - 2:i + 3].max() or body[i] < 3 * noise[i, 0] or body[i] < body.max() * 10 ** (-32 / 20):
                continue
            env = np.sqrt((mag[i - 1:i + 2] ** 2).sum(0))
            struck, alone = int(np.argmin(abs(t - .05))), voice or .60
            want = env.copy()
            want[struck:] = np.minimum.accumulate(np.convolve(np.pad(env, 4, 'edge'), np.ones(9) / 9, 'valid')[struck:])
            heard = (t > .10) & (t < alone)
            fall = min(np.polyfit(t[heard], np.log(want[heard] + 1e-9), 1)[0], -2)
            k = int(np.argmin(abs(t - alone)))   # from here the note goes on falling as it did
            want[k:] = np.minimum(want[k:], want[k] * np.exp(fall * (t[k:] - t[k])))
            keep = np.clip(want / (env + 1e-12), 0, 1)
            for d, part in ((-2, .35), (-1, 1), (0, 1), (1, 1), (2, .35)):
                gain[i + d] = np.maximum(gain[i + d], keep * part)
    y = istft(Z * gain, SR, nperseg=N, noverlap=N - HOP)[1][:len(x)]
    # start 3 ms before the hit, which is looked for only near its known time: the stroke before may still ring
    a = int((PRE - .02) * SR)
    env = np.array([np.sqrt((x[i:i + 88] ** 2).mean()) for i in range(a, a + int(.06 * SR), 44)])
    y = y[a + int(np.argmax(env > env.max() * .35)) * 44 - int(.003 * SR):].copy()
    n_in, n_out = int(.002 * SR), int((.35 if rings else .06) * SR)
    y[:n_in] *= np.linspace(0, 1, n_in)
    y[-n_out:] *= np.cos(np.linspace(0, np.pi / 2, n_out)) ** 2
    return level(y)

done = {k: level(tone(k, cut(*v))) for k, v in STROKES.items()}
dhin = np.zeros(max(len(done['thi']), len(done['ge'])))   # dhin = the open bass and the long tone together
dhin[:len(done['thi'])] += .8 * done['thi']
dhin[:len(done['ge'])] += .9 * done['ge']
done['dhin'] = dhin
done = {k: level(x, LOUD[k]) for k, x in done.items()}

os.makedirs(OUT, exist_ok=True)
for name, x in done.items():
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '192k', os.path.join(OUT, name + '.mp3')],
                   input=(x * 32767).astype(np.int16).tobytes(), check=True)
    print(f'{name:5} {len(x) / SR:.2f}s')
