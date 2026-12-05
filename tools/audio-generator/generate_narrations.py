#!/usr/bin/env python3
"""
Gerador em lote de locuções em Português Brasileiro (Kokoro PT-BR)
para o guia interativo Madrid & Londres 2027.

- Lê as narrações diretamente da camada de dados em /content/
  (index.json + london-tours-*.json + audio-narrations.json).
- Carrega o modelo Kokoro (lang_code='p') uma única vez.
- Gera um arquivo WAV independente (24 kHz) por parada:
  public/audio/tours/tour-XX-stop-YY.wav
- Mantém public/audio/tours/audio-index.json com hash SHA-256 do texto+voz
  para pular áudios cujo texto não mudou e regerar os alterados.
- Registra a duração real de cada arquivo e sinaliza áudios < 60s para revisão,
  sem repetir texto nem inserir pausas artificiais.
- Mantém public/audio/tours/audio-errors.json para reprocessar apenas falhas (--only-errors).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import wave
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DEFAULT_LANG_CODE = "p"  # Português Brasileiro no Kokoro
DEFAULT_VOICE = "pf_dora"  # Vozes PT-BR suportadas: pf_dora, pm_alex, pm_santa
SUPPORTED_PTBR_VOICES = ("pf_dora", "pm_alex", "pm_santa")
SAMPLE_RATE = 24000
MIN_RECOMMENDED_SECONDS = 60.0


@dataclass
class StopNarrationTask:
    key: str
    tour_id: str
    tour_order: int
    tour_title: str
    stop_id: str
    stop_order: int
    stop_name: str
    narration_source: str
    text: str
    filename: str
    relative_url: str


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def compute_text_hash(text: str, voice: str, speed: float, lang_code: str) -> str:
    payload = f"{lang_code}|{voice}|{speed:.3f}|{text}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    with tmp_path.open("w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    tmp_path.replace(path)


def read_wav_duration_seconds(wav_path: Path) -> float:
    with wave.open(str(wav_path), "rb") as wf:
        frames = wf.getnframes()
        rate = wf.getframerate()
        if rate <= 0:
            return 0.0
        return round(frames / float(rate), 2)


def collect_stop_tasks(content_dir: Path) -> list[StopNarrationTask]:
    index_path = content_dir / "index.json"
    if not index_path.exists():
        raise FileNotFoundError(f"Arquivo não encontrado: {index_path}")

    index_data = load_json(index_path)

    # Carrega o arquivo separado de novas narrações (.docx)
    narrations_path = content_dir / "audio-narrations.json"
    overrides: dict[str, dict[str, Any]] = {}
    if narrations_path.exists():
        narrations_data = load_json(narrations_path)
        for item in narrations_data.get("matches", []):
            key = f"{item['tour_id']}::{item['stop_id']}"
            overrides[key] = item

    # Carrega os grupos JSON referenciados no index.json
    tours_by_id: dict[str, dict[str, Any]] = {}
    for group in index_data.get("groups", []):
        group_json_path = content_dir / group["json"]
        if not group_json_path.exists():
            raise FileNotFoundError(f"Grupo JSON ausente: {group_json_path}")
        group_data = load_json(group_json_path)
        for tour in group_data.get("tours", []):
            tours_by_id[tour["id"]] = tour

    tasks: list[StopNarrationTask] = []
    sorted_index_tours = sorted(index_data.get("tours", []), key=lambda t: t["order"])

    for entry in sorted_index_tours:
        tour = tours_by_id.get(entry["id"])
        if not tour:
            raise ValueError(f"Tour '{entry['id']}' listado em index.json não encontrado nos grupos.")

        tour_order = int(tour["order"])
        for stop_idx, stop in enumerate(tour.get("stops", []), start=1):
            stop_id = stop["id"]
            key = f"{tour['id']}::{stop_id}"
            override = overrides.get(key)

            if override and override.get("audio_narration"):
                narration_text = override["audio_narration"].strip()
                narration_source = "docx_update"
            else:
                narration_text = str(stop.get("audio_narration", "")).strip()
                narration_source = "original_content"

            filename = f"tour-{tour_order:02d}-stop-{stop_idx:02d}.wav"
            relative_url = f"audio/tours/{filename}"

            tasks.append(
                StopNarrationTask(
                    key=key,
                    tour_id=tour["id"],
                    tour_order=tour_order,
                    tour_title=tour["title"],
                    stop_id=stop_id,
                    stop_order=stop_idx,
                    stop_name=stop["name"],
                    narration_source=narration_source,
                    text=narration_text,
                    filename=filename,
                    relative_url=relative_url,
                )
            )

    return tasks


def load_existing_manifest(index_file: Path) -> dict[str, Any]:
    if index_file.exists():
        try:
            data = load_json(index_file)
            if isinstance(data, dict) and isinstance(data.get("items"), dict):
                return data
        except Exception:
            pass
    return {
        "version": 1,
        "generated_at": None,
        "source_data_file": "content/audio-narrations.json",
        "voice": DEFAULT_VOICE,
        "lang_code": DEFAULT_LANG_CODE,
        "speed": 1.0,
        "sample_rate": SAMPLE_RATE,
        "min_recommended_duration_seconds": MIN_RECOMMENDED_SECONDS,
        "total_stops": 0,
        "generated_count": 0,
        "skipped_unchanged_count": 0,
        "under_60s_count": 0,
        "error_count": 0,
        "items": {},
        "under_60s_review": [],
        "errors": [],
    }


def load_existing_errors(errors_file: Path) -> list[dict[str, Any]]:
    if errors_file.exists():
        try:
            data = load_json(errors_file)
            if isinstance(data, list):
                return data
        except Exception:
            pass
    return []


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    repo_root = Path(__file__).resolve().parents[2]
    parser = argparse.ArgumentParser(
        description="Gera arquivos WAV em lote para as narrações dos Walking Tours usando Kokoro PT-BR."
    )
    parser.add_argument(
        "--content-dir",
        type=Path,
        default=repo_root / "content",
        help="Diretório de dados (/content).",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=repo_root / "public" / "audio" / "tours",
        help="Diretório de saída para os arquivos .wav e áudio-index.json.",
    )
    parser.add_argument(
        "--voice",
        default=DEFAULT_VOICE,
        help=f"Voz PT-BR do Kokoro (padrão: {DEFAULT_VOICE}; opções comuns: {', '.join(SUPPORTED_PTBR_VOICES)}).",
    )
    parser.add_argument(
        "--lang-code",
        default=DEFAULT_LANG_CODE,
        help=f"Código de idioma no Kokoro (padrão: '{DEFAULT_LANG_CODE}' para Português Brasileiro).",
    )
    parser.add_argument(
        "--speed",
        type=float,
        default=1.0,
        help="Velocidade de locução (padrão: 1.0; não altera o texto nem insere pausas artificiais).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Regera todos os áudios mesmo quando o hash do texto não mudou.",
    )
    parser.add_argument(
        "--only-errors",
        action="store_true",
        help="Processa apenas as paradas registradas em audio-errors.json.",
    )
    parser.add_argument(
        "--tour-id",
        default=None,
        help="Processa apenas um tour específico (ex.: london-01-east-end).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Valida as 40 paradas, hashes e nomes de saída sem carregar o modelo nem gravar WAVs.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    content_dir: Path = args.content_dir.resolve()
    output_dir: Path = args.output_dir.resolve()
    index_file = output_dir / "audio-index.json"
    errors_file = output_dir / "audio-errors.json"

    tasks = collect_stop_tasks(content_dir)
    manifest = load_existing_manifest(index_file)
    existing_items: dict[str, dict[str, Any]] = dict(manifest.get("items", {}))
    prior_errors = load_existing_errors(errors_file)
    prior_error_keys = {item.get("key") for item in prior_errors if item.get("key")}

    target_tasks = tasks
    if args.tour_id:
        target_tasks = [t for t in target_tasks if t.tour_id == args.tour_id]

    if args.only_errors:
        if not prior_error_keys:
            print("Nenhuma falha pendente em audio-errors.json. Nada a reprocessar.")
            return 0
        target_tasks = [t for t in target_tasks if t.key in prior_error_keys]

    to_generate: list[StopNarrationTask] = []
    skipped_keys: set[str] = set()

    for task in target_tasks:
        text_hash = compute_text_hash(task.text, args.voice, args.speed, args.lang_code)
        prev = existing_items.get(task.key)
        wav_path = output_dir / task.filename

        if (
            not args.force
            and not args.only_errors
            and prev
            and prev.get("text_sha256") == text_hash
            and prev.get("status") in ("generated", "skipped_unchanged")
            and wav_path.exists()
        ):
            skipped_keys.add(task.key)
        else:
            to_generate.append(task)

    print(f"Total de paradas no projeto: {len(tasks)}")
    print(f"Paradas no escopo desta execução: {len(target_tasks)}")
    print(f"Puladas (texto inalterado + WAV existente): {len(skipped_keys)}")
    print(f"Para gerar nesta execução: {len(to_generate)}")

    if args.dry_run:
        docx_count = sum(1 for t in tasks if t.narration_source == "docx_update")
        orig_count = sum(1 for t in tasks if t.narration_source == "original_content")
        print(f"[dry-run] Origem das narrações: {docx_count} atualizadas (.docx) + {orig_count} originais mantidas.")
        for task in to_generate[:10]:
            print(f"  - {task.filename} [{task.narration_source}] ({len(task.text)} chars) -> {task.stop_name}")
        if len(to_generate) > 10:
            print(f"  ... e mais {len(to_generate) - 10} paradas.")
        return 0

    pipeline = None
    np_mod = None
    sf_mod = None

    if to_generate:
        try:
            import numpy as np  # type: ignore
            import soundfile as sf  # type: ignore
            from kokoro import KPipeline  # type: ignore
        except ImportError as exc:
            print(
                "Erro: dependências do gerador não encontradas. "
                "Instale com: pip install -r tools/audio-generator/requirements.txt "
                "(e garanta 'espeak-ng' instalado no sistema).\n"
                f"Detalhe: {exc}",
                file=sys.stderr,
            )
            return 2

        np_mod = np
        sf_mod = sf
        print(f"Carregando modelo Kokoro uma única vez (lang_code='{args.lang_code}', voz='{args.voice}')...")
        pipeline = KPipeline(lang_code=args.lang_code)

    output_dir.mkdir(parents=True, exist_ok=True)
    error_map: dict[str, dict[str, Any]] = {
        err["key"]: err for err in prior_errors if isinstance(err, dict) and err.get("key")
    }

    # Atualiza status das puladas mantendo duração já registrada
    for task in target_tasks:
        if task.key in skipped_keys:
            prev = dict(existing_items[task.key])
            wav_path = output_dir / task.filename
            duration = prev.get("duration_seconds")
            if duration is None and wav_path.exists():
                duration = read_wav_duration_seconds(wav_path)
            prev["status"] = "skipped_unchanged"
            prev["duration_seconds"] = duration
            prev["needs_review_under_60s"] = bool(duration is not None and duration < MIN_RECOMMENDED_SECONDS)
            existing_items[task.key] = prev
            error_map.pop(task.key, None)

    generated_now = 0
    for idx, task in enumerate(to_generate, start=1):
        wav_path = output_dir / task.filename
        text_hash = compute_text_hash(task.text, args.voice, args.speed, args.lang_code)
        print(f"[{idx}/{len(to_generate)}] Gerando {task.filename} · {task.tour_title} / {task.stop_name}...")

        try:
            if not task.text or task.text.lower() == "a confirmar":
                raise ValueError("Texto de narração vazio ou marcado como 'A confirmar'.")

            assert pipeline is not None and np_mod is not None and sf_mod is not None

            audio_chunks = []
            for _gs, _ps, audio in pipeline(
                task.text,
                voice=args.voice,
                speed=args.speed,
                split_pattern=r"\n+",
            ):
                if audio is not None and len(audio) > 0:
                    audio_chunks.append(np_mod.asarray(audio, dtype=np_mod.float32))

            if not audio_chunks:
                raise RuntimeError("Kokoro não retornou amostras de áudio para o texto.")

            full_audio = np_mod.concatenate(audio_chunks) if len(audio_chunks) > 1 else audio_chunks[0]
            sf_mod.write(str(wav_path), full_audio, SAMPLE_RATE, subtype="PCM_16")

            duration_seconds = round(float(len(full_audio)) / float(SAMPLE_RATE), 2)
            under_60s = duration_seconds < MIN_RECOMMENDED_SECONDS

            existing_items[task.key] = {
                "key": task.key,
                "tour_id": task.tour_id,
                "tour_order": task.tour_order,
                "tour_title": task.tour_title,
                "stop_id": task.stop_id,
                "stop_order": task.stop_order,
                "stop_name": task.stop_name,
                "narration_source": task.narration_source,
                "filename": task.filename,
                "relative_url": task.relative_url,
                "voice": args.voice,
                "lang_code": args.lang_code,
                "speed": args.speed,
                "sample_rate": SAMPLE_RATE,
                "duration_seconds": duration_seconds,
                "needs_review_under_60s": under_60s,
                "text_sha256": text_hash,
                "text_char_count": len(task.text),
                "status": "generated",
                "generated_at": utc_now_iso(),
            }
            error_map.pop(task.key, None)
            generated_now += 1
            flag_label = " [REVISAR < 60s]" if under_60s else ""
            print(f"    OK ({duration_seconds:.2f}s){flag_label}")
        except Exception as exc:
            err_msg = str(exc)
            print(f"    ERRO em {task.filename}: {err_msg}", file=sys.stderr)
            error_entry = {
                "key": task.key,
                "tour_id": task.tour_id,
                "tour_order": task.tour_order,
                "stop_id": task.stop_id,
                "stop_order": task.stop_order,
                "stop_name": task.stop_name,
                "filename": task.filename,
                "error": err_msg,
                "timestamp": utc_now_iso(),
            }
            error_map[task.key] = error_entry
            if task.key not in existing_items:
                existing_items[task.key] = {
                    "key": task.key,
                    "tour_id": task.tour_id,
                    "tour_order": task.tour_order,
                    "tour_title": task.tour_title,
                    "stop_id": task.stop_id,
                    "stop_order": task.stop_order,
                    "stop_name": task.stop_name,
                    "narration_source": task.narration_source,
                    "filename": task.filename,
                    "relative_url": task.relative_url,
                    "voice": args.voice,
                    "lang_code": args.lang_code,
                    "speed": args.speed,
                    "sample_rate": SAMPLE_RATE,
                    "duration_seconds": None,
                    "needs_review_under_60s": False,
                    "text_sha256": text_hash,
                    "text_char_count": len(task.text),
                    "status": "error",
                    "generated_at": None,
                }
            else:
                existing_items[task.key]["status"] = "error"

        # Salva o índice incrementalmente a cada parada processada
        sorted_errors = sorted(error_map.values(), key=lambda e: (e["tour_order"], e["stop_order"]))
        under_60s_list = sorted(
            [k for k, v in existing_items.items() if v.get("needs_review_under_60s")]
        )
        updated_manifest = {
            "version": 1,
            "generated_at": utc_now_iso(),
            "source_data_file": "content/audio-narrations.json",
            "voice": args.voice,
            "lang_code": args.lang_code,
            "speed": args.speed,
            "sample_rate": SAMPLE_RATE,
            "min_recommended_duration_seconds": MIN_RECOMMENDED_SECONDS,
            "total_stops": len(tasks),
            "generated_count": sum(
                1 for v in existing_items.values() if v.get("status") in ("generated", "skipped_unchanged")
            ),
            "skipped_unchanged_count": len(skipped_keys),
            "under_60s_count": len(under_60s_list),
            "error_count": len(sorted_errors),
            "items": dict(sorted(existing_items.items())),
            "under_60s_review": under_60s_list,
            "errors": sorted_errors,
        }
        write_json(index_file, updated_manifest)
        write_json(errors_file, sorted_errors)

    # Atualiza manifesto mesmo se todas as paradas foram puladas
    sorted_errors = sorted(error_map.values(), key=lambda e: (e["tour_order"], e["stop_order"]))
    under_60s_list = sorted(
        [k for k, v in existing_items.items() if v.get("needs_review_under_60s")]
    )
    final_manifest = {
        "version": 1,
        "generated_at": utc_now_iso(),
        "source_data_file": "content/audio-narrations.json",
        "voice": args.voice,
        "lang_code": args.lang_code,
        "speed": args.speed,
        "sample_rate": SAMPLE_RATE,
        "min_recommended_duration_seconds": MIN_RECOMMENDED_SECONDS,
        "total_stops": len(tasks),
        "generated_count": sum(
            1 for v in existing_items.values() if v.get("status") in ("generated", "skipped_unchanged")
        ),
        "skipped_unchanged_count": len(skipped_keys),
        "under_60s_count": len(under_60s_list),
        "error_count": len(sorted_errors),
        "items": dict(sorted(existing_items.items())),
        "under_60s_review": under_60s_list,
        "errors": sorted_errors,
    }
    write_json(index_file, final_manifest)
    write_json(errors_file, sorted_errors)

    print(
        f"Concluído: {generated_now} gerados nesta execução, "
        f"{len(skipped_keys)} pulados, {len(under_60s_list)} < 60s para revisão, "
        f"{len(sorted_errors)} erros."
    )
    return 1 if sorted_errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
