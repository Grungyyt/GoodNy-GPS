#!/usr/bin/env python3
"""Génère les annonces vocales de navigation de GoodNy avec Piper TTS.

Sortie
------
- Un fichier WAV 22,05 kHz, mono, 16 bits par phrase dans ``./audio``.
- ``./audio/manifest.json`` : objet JSON ``clé -> {"file": ..., "text": ...}``.
- Les fichiers déjà présents ne sont pas régénérés, sauf avec ``--force``.

Usage
-----
    python generate_voice.py
    python generate_voice.py --force

Dépendances à installer
-----------------------
- Python 3.9 ou plus récent.
- Python : ``python -m pip install piper-tts`` (installe aussi numpy et
  onnxruntime ; espeak-ng est embarqué dans le paquet).
- Système : ``ffplay`` (paquet ``ffmpeg``) uniquement pour la lecture directe
  sans fichier, pas pour générer les WAV.
- Réseau au premier lancement : téléchargement de la voix
  ``fr_FR-siwis-medium`` depuis Hugging Face dans ``.piper-voices/``
  (environ 61 Mo, cache local ensuite). Hors ligne une fois téléchargée.

Licences des dépendances et du modèle
-------------------------------------
- Piper 1 (``piper-tts``, OHF-Voice/piper1-gpl) : GPL-3.0-or-later.
- ``onnxruntime`` : MIT.
- ``numpy`` : BSD-3-Clause.
- Voix ``fr_FR-siwis-medium`` : SIWIS French Speech Synthesis Database
  (Université d'Édimbourg), CC BY 4.0 — attribution : Junichi Yamagishi,
  Pierre-Édouard Honnet, Philip N. Garner et Alexandros Lazaridis
  (University of Edinburgh, CSTR, 2017), « The SIWIS French Speech Synthesis
  Database », CC BY 4.0.
- ``espeak-ng`` (embarqué dans piper-tts) : GPL-3.0-or-later.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import wave
from pathlib import Path

try:
    import numpy as np
except ImportError:  # L'import réel est vérifié au moment de synthétiser.
    np = None  # type: ignore[assignment]

# --- Voix et modèle -------------------------------------------------------
VOICE_NAME = "fr_FR-siwis-medium"
VOICE_DIR = Path(os.environ.get("PIPER_VOICE_DIR", ".piper-voices"))
VOICE_MODEL_PATH = VOICE_DIR / f"{VOICE_NAME}.onnx"
VOICE_CONFIG_PATH = VOICE_DIR / f"{VOICE_NAME}.onnx.json"
SAMPLE_RATE = 22_050  # fr_FR-siwis-medium produit du 22,05 kHz.
LENGTH_SCALE = 1.0  # < 1 accélère, > 1 ralentit.
NOISE_SCALE = 0.667
NOISE_W_SCALE = 0.8

# --- Sortie ---------------------------------------------------------------
AUDIO_DIR = Path("audio")
MANIFEST_NAME = "manifest.json"

# --- Traitement audio -----------------------------------------------------
TRIM_THRESHOLD_RATIO = 0.02  # Seuil relatif au pic (~-34 dB) pour couper les silences.
TRIM_PAD_SECONDS = 0.02  # Marge courte autour de la parole pour éviter une attaque sèche.
TARGET_RMS_DBFS = -20.0  # Volume cible commun à tous les fichiers.
PEAK_CEILING = 0.95  # Plafond pour éviter la saturation.
FADE_SECONDS = 0.008  # Fondu d'entrée/sortie contre les clics.

# --- Phrases --------------------------------------------------------------
# Les nombres sont écrits en toutes lettres : c'est le texte envoyé à la synthèse.
PHRASES: dict[str, str] = {
    # Manœuvres
    "maneuver_right": "Tournez à droite.",
    "maneuver_left": "Tournez à gauche.",
    "maneuver_slight_right": "Serrez à droite.",
    "maneuver_slight_left": "Serrez à gauche.",
    "maneuver_straight": "Continuez tout droit.",
    "maneuver_uturn": "Faites demi-tour.",
    "maneuver_exit": "Prenez la sortie.",
    "maneuver_roundabout_1": "Au rond-point, prenez la première sortie.",
    "maneuver_roundabout_2": "Au rond-point, prenez la deuxième sortie.",
    "maneuver_roundabout_3": "Au rond-point, prenez la troisième sortie.",
    "maneuver_roundabout_4": "Au rond-point, prenez la quatrième sortie.",
    "maneuver_roundabout_5": "Au rond-point, prenez la cinquième sortie.",
    "maneuver_roundabout_6": "Au rond-point, prenez la sixième sortie.",
    # Distances
    "distance_50": "Dans cinquante mètres.",
    "distance_100": "Dans cent mètres.",
    "distance_200": "Dans deux cents mètres.",
    "distance_300": "Dans trois cents mètres.",
    "distance_500": "Dans cinq cents mètres.",
    "distance_1000": "Dans un kilomètre.",
    "distance_2000": "Dans deux kilomètres.",
    "distance_5000": "Dans cinq kilomètres.",
    # Alertes
    "alert_traffic": "Bouchon signalé.",
    "alert_accident": "Accident signalé.",
    "alert_danger": "Danger sur la route.",
    "alert_police": "Police signalée.",
    "alert_road_closed": "Route fermée.",
    "alert_speeding": "Vous dépassez la limite de vitesse.",
    # Trajet
    "trip_start": "C'est parti.",
    "trip_reroute": "Recalcul de l'itinéraire.",
    "trip_arrived": "Vous êtes arrivé.",
}


def validate_phrases() -> None:
    """Vérifie que les clés sont sûres et que les textes sont courts et sans chiffres."""
    for key, text in PHRASES.items():
        if not re.fullmatch(r"[a-z0-9_]+", key):
            raise ValueError(f"Clé invalide : {key!r}")
        if not text or len(text) > 80:
            raise ValueError(f"Phrase trop longue ou vide pour {key!r}")
        if re.search(r"\d", text):
            raise ValueError(f"Chiffre interdit dans le texte synthétisé ({key!r}) : {text!r}")
        if not text.endswith("."):
            raise ValueError(f"Ponctuation finale manquante pour {key!r} : {text!r}")


def require_numpy() -> None:
    if np is None:
        raise SystemExit(
            "Dépendance manquante : numpy. Installez : python -m pip install piper-tts"
        )


def trim_silence(audio: "np.ndarray", sample_rate: int = SAMPLE_RATE) -> "np.ndarray":
    """Coupe les silences au début et à la fin, avec une petite marge de 20 ms."""
    samples = np.asarray(audio, dtype=np.float32).reshape(-1)
    if samples.size == 0:
        return samples
    peak = float(np.max(np.abs(samples)))
    if peak <= 1e-6:
        return samples
    threshold = max(peak * TRIM_THRESHOLD_RATIO, 1e-5)
    active = np.flatnonzero(np.abs(samples) > threshold)
    if active.size == 0:
        return samples
    pad = int(round(TRIM_PAD_SECONDS * sample_rate))
    start = max(0, int(active[0]) - pad)
    end = min(samples.size, int(active[-1]) + 1 + pad)
    return samples[start:end]


def normalize_volume(audio: "np.ndarray", sample_rate: int = SAMPLE_RATE) -> "np.ndarray":
    """Harmonise le volume (RMS cible commun) sans dépasser le plafond de crête."""
    samples = np.asarray(audio, dtype=np.float32).reshape(-1).copy()
    if samples.size == 0:
        return samples
    rms = float(np.sqrt(np.mean(np.square(samples, dtype=np.float64))))
    peak = float(np.max(np.abs(samples)))
    if rms <= 1e-9 or peak <= 1e-9:
        return samples

    target_rms = 10.0 ** (TARGET_RMS_DBFS / 20.0)
    gain = target_rms / rms
    if peak * gain > PEAK_CEILING:
        gain = PEAK_CEILING / peak
    samples *= np.float32(gain)

    fade = min(int(round(FADE_SECONDS * sample_rate)), samples.size // 2)
    if fade > 0:
        ramp = np.linspace(0.0, 1.0, fade, dtype=np.float32)
        samples[:fade] *= ramp
        samples[-fade:] *= ramp[::-1]
    return samples


def process_audio(audio: "np.ndarray", sample_rate: int = SAMPLE_RATE) -> "np.ndarray":
    """Coupe les silences puis harmonise le volume."""
    return normalize_volume(trim_silence(audio, sample_rate), sample_rate)


def write_wav(path: Path, audio: "np.ndarray", sample_rate: int = SAMPLE_RATE) -> None:
    """Écrit un WAV PCM 16 bits, mono, au débit demandé (22,05 kHz par défaut)."""
    pcm = np.round(np.clip(audio, -1.0, 1.0) * 32767.0).astype("<i2")
    tmp_path = path.with_name(path.name + ".tmp")
    try:
        with wave.open(str(tmp_path), "wb") as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)
            wav_file.setframerate(sample_rate)
            wav_file.writeframes(pcm.tobytes())
        tmp_path.replace(path)
    except Exception:
        tmp_path.unlink(missing_ok=True)
        raise


def build_manifest() -> dict[str, dict[str, str]]:
    return {
        key: {"file": f"{key}.wav", "text": text}
        for key, text in PHRASES.items()
    }


def write_manifest(path: Path) -> None:
    tmp_path = path.with_name(path.name + ".tmp")
    payload = json.dumps(build_manifest(), ensure_ascii=False, indent=2) + "\n"
    tmp_path.write_text(payload, encoding="utf-8")
    tmp_path.replace(path)


def ensure_voice() -> None:
    """Télécharge la voix Piper dans .piper-voices au premier lancement."""
    if VOICE_MODEL_PATH.exists() and VOICE_CONFIG_PATH.exists():
        return
    print(f"Voix absente : téléchargement de {VOICE_NAME} dans {VOICE_DIR}…")
    VOICE_DIR.mkdir(parents=True, exist_ok=True)
    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "piper_tts.download_voices",
            VOICE_NAME,
            "--download-dir",
            str(VOICE_DIR),
        ],
        check=False,
    )
    if result.returncode != 0 or not VOICE_MODEL_PATH.exists() or not VOICE_CONFIG_PATH.exists():
        raise SystemExit(
            "Téléchargement de la voix Piper impossible. Vérifiez l'accès à Hugging Face "
            f"puis relancez, ou copiez {VOICE_NAME}.onnx et {VOICE_NAME}.onnx.json dans {VOICE_DIR}."
        )


def load_voice():
    """Charge Piper et la voix française fr_FR-siwis-medium (cache local)."""
    try:
        from piper_tts import PiperVoice
    except ImportError as exc:
        raise SystemExit(
            "Dépendance manquante : piper-tts. Installez : python -m pip install piper-tts"
        ) from exc

    ensure_voice()
    try:
        return PiperVoice.load(str(VOICE_MODEL_PATH), config_path=str(VOICE_CONFIG_PATH))
    except Exception as exc:  # modèle corrompu, onnxruntime absent…
        raise SystemExit(f"Impossible de charger la voix Piper {VOICE_NAME} : {exc}") from exc


def synthesize(voice, text: str) -> "np.ndarray":
    """Synthétise une phrase et renvoie un tableau numpy mono en float32."""
    from piper_tts import SynthesisConfig

    syn_config = SynthesisConfig(
        length_scale=LENGTH_SCALE,
        noise_scale=NOISE_SCALE,
        noise_w_scale=NOISE_W_SCALE,
    )
    chunks = []
    for chunk in voice.synthesize(text, syn_config):
        array = np.asarray(chunk.audio_float_array, dtype=np.float32).reshape(-1)
        if array.size > 0:
            chunks.append(array)

    if not chunks:
        raise RuntimeError(f"Piper n'a produit aucun audio pour : {text!r}")
    return np.concatenate(chunks)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Génère les annonces vocales de navigation GoodNy avec Piper TTS."
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Régénère aussi les fichiers WAV déjà présents.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    validate_phrases()

    audio_dir = AUDIO_DIR
    audio_dir.mkdir(parents=True, exist_ok=True)
    targets = [
        (key, text, audio_dir / f"{key}.wav")
        for key, text in PHRASES.items()
    ]
    to_generate = [
        (key, text, path)
        for key, text, path in targets
        if args.force or not path.exists()
    ]
    skipped = len(targets) - len(to_generate)

    if to_generate:
        require_numpy()
        voice = load_voice()
        sample_rate = voice.config.sample_rate
        for index, (key, text, path) in enumerate(to_generate, 1):
            raw_audio = synthesize(voice, text)
            processed = process_audio(raw_audio, sample_rate)
            write_wav(path, processed, sample_rate)
            duration = processed.size / sample_rate
            print(f"[{index}/{len(to_generate)}] {key}.wav ({duration:.2f} s)")
    else:
        print("Tous les fichiers audio existent déjà (--force pour les régénérer).")

    manifest_path = audio_dir / MANIFEST_NAME
    write_manifest(manifest_path)
    print(
        f"Terminé : {len(to_generate)} généré(s), {skipped} conservé(s). "
        f"Manifeste : {manifest_path}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
