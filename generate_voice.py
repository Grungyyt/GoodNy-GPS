#!/usr/bin/env python3
"""Génère les annonces vocales de navigation de GoodNy avec Kokoro-82M.

Sortie
------
- Un fichier WAV 24 kHz, mono, 16 bits par phrase dans ``./audio``.
- ``./audio/manifest.json`` : objet JSON ``clé -> {"file": ..., "text": ...}``.
- Les fichiers déjà présents ne sont pas régénérés, sauf avec ``--force``.

Usage
-----
    python generate_voice.py
    python generate_voice.py --force

Dépendances à installer
-----------------------
- Python 3.10 à 3.12 (limite du paquet ``kokoro``).
- Python : ``python -m pip install "kokoro>=0.9.4" numpy``
- Système : ``espeak-ng``, requis pour la phonétisation du français par misaki.
  Debian / Ubuntu : ``sudo apt-get install espeak-ng``
- Réseau au premier lancement : téléchargement du modèle ``hexgrad/Kokoro-82M``
  (environ 330 Mo) et de la voix ``ff_siwis`` depuis Hugging Face (cache local
  ensuite).

Licences des dépendances et du modèle
-------------------------------------
- Kokoro-82M (poids ``hexgrad/Kokoro-82M``) : Apache-2.0.
- ``kokoro`` (bibliothèque d'inférence) : Apache-2.0.
- ``misaki`` (graphèmes -> phonèmes) : Apache-2.0.
- Voix ``ff_siwis`` : SIWIS French Speech Synthesis Database (Université
  d'Édimbourg), CC BY 4.0 — attribution : Junichi Yamagishi, Pierre-Édouard
  Honnet, Philip N. Garner et Alexandros Lazaridis (University of Edinburgh,
  CSTR, 2017), « The SIWIS French Speech Synthesis Database », CC BY 4.0.
- ``torch`` : BSD-3-Clause.
- ``huggingface_hub``, ``transformers``, ``tokenizers`` : Apache-2.0.
- ``numpy`` : BSD-3-Clause.
- ``phonemizer-fork`` (dépendance de misaki) : GPL-3.0-or-later.
- ``espeakng-loader`` / ``espeak-ng`` (synthèse phonétique) : GPL-3.0.
- ``num2words`` (dépendance transitive) : LGPL-2.1.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import wave
from pathlib import Path

try:
    import numpy as np
except ImportError:  # L'import réel est vérifié au moment de synthétiser.
    np = None  # type: ignore[assignment]

# --- Voix et modèle -------------------------------------------------------
VOICE = "ff_siwis"
LANG_CODE = "f"
SPEED = 1.0
MODEL_ID = "hexgrad/Kokoro-82M"
SAMPLE_RATE = 24_000  # Kokoro-82M produit du 24 kHz.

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
            "Dépendance manquante : numpy. Installez : "
            'python -m pip install "kokoro>=0.9.4" numpy'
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
    """Écrit un WAV PCM 16 bits, mono, au débit demandé (24 kHz par défaut)."""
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


def load_pipeline():
    """Charge Kokoro-82M et la pipeline française (téléchargement au premier appel)."""
    try:
        from kokoro import KPipeline
    except ImportError as exc:
        raise SystemExit(
            "Dépendance manquante : kokoro. Installez : "
            'python -m pip install "kokoro>=0.9.4" numpy'
        ) from exc

    try:
        return KPipeline(lang_code=LANG_CODE, repo_id=MODEL_ID)
    except Exception as exc:  # espeak-ng absent, réseau coupé, cache corrompu…
        raise SystemExit(
            "Impossible de charger Kokoro-82M (vérifiez espeak-ng et l'accès à "
            f"Hugging Face) : {exc}"
        ) from exc


def synthesize(pipeline, text: str) -> "np.ndarray":
    """Synthétise une phrase et renvoie un tableau numpy mono en float32."""
    chunks = []
    for result in pipeline(text, voice=VOICE, speed=SPEED):
        audio = getattr(result, "audio", None)
        if audio is None:
            try:
                audio = result[2]
            except (TypeError, IndexError, KeyError):
                audio = None
        if audio is None:
            continue
        if hasattr(audio, "detach"):  # Tenseur torch.
            audio = audio.detach().cpu().numpy()
        elif hasattr(audio, "cpu"):  # Autre tenseur.
            audio = audio.cpu().numpy()
        array = np.asarray(audio, dtype=np.float32).reshape(-1)
        if array.size > 0:
            chunks.append(array)

    if not chunks:
        raise RuntimeError(f"Kokoro n'a produit aucun audio pour : {text!r}")
    return np.concatenate(chunks)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Génère les annonces vocales de navigation GoodNy avec Kokoro-82M."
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
        pipeline = load_pipeline()
        for index, (key, text, path) in enumerate(to_generate, 1):
            raw_audio = synthesize(pipeline, text)
            processed = process_audio(raw_audio, SAMPLE_RATE)
            write_wav(path, processed, SAMPLE_RATE)
            duration = processed.size / SAMPLE_RATE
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
