import hashlib
import json
import logging
import os
import re
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import requests

logger = logging.getLogger("ml-service.rag")

APP_DIR = os.path.dirname(os.path.abspath(__file__))
SERVICE_DIR = os.path.dirname(APP_DIR)
KB_DIR = os.path.join(SERVICE_DIR, "knowledge_base")
CACHE_PATH = os.path.join(KB_DIR, ".embeddings_cache.json")
ENV_PATH = os.path.join(SERVICE_DIR, ".env")

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"


def _load_local_env() -> None:
    """Memuat variabel dari ml-service/.env bila belum tersedia di environment."""
    if not os.path.exists(ENV_PATH):
        return
    try:
        with open(ENV_PATH, "r", encoding="utf-8") as f:
            for raw in f:
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, val = line.split("=", 1)
                key = key.strip()
                val = val.strip().strip('"').strip("'")
                if key and key not in os.environ:
                    os.environ[key] = val
    except Exception as exc:
        logger.warning(f"Gagal membaca .env lokal: {exc}")


_load_local_env()


def _get_api_key() -> str:
    return os.environ.get("GEMINI_API_KEY", "").strip()


def _get_chat_model() -> str:
    return os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"


def _get_embed_model() -> str:
    return os.environ.get("GEMINI_EMBED_MODEL", "gemini-embedding-001").strip() or "gemini-embedding-001"


def _get_router_config() -> Tuple[str, str, str]:
    base_url = os.environ.get("AI_BASE_URL", "").strip().rstrip("/")
    api_key = os.environ.get("AI_API_KEY", "").strip()
    model = os.environ.get("AI_MODEL", "").strip() or _get_chat_model()
    return base_url, api_key, model


def _load_chunks() -> List[Dict[str, str]]:
    """Membaca file .md/.txt di knowledge_base dan memecahnya per bagian/paragraf."""
    if not os.path.isdir(KB_DIR):
        return []

    chunks: List[Dict[str, str]] = []
    for fname in sorted(os.listdir(KB_DIR)):
        if not (fname.endswith(".md") or fname.endswith(".txt")):
            continue
        fpath = os.path.join(KB_DIR, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read().strip()
        if not content:
            continue

        lines = content.splitlines()
        doc_title = fname
        for ln in lines:
            if ln.startswith("# "):
                doc_title = ln[2:].strip()
                break

        # Pecah berdasarkan heading ## agar konteks tetap utuh
        sections = re.split(r"(?=^##\s+)", content, flags=re.MULTILINE)
        for sec in sections:
            sec = sec.strip()
            if not sec:
                continue
            if len(sec) <= 850:
                chunks.append({"source": doc_title, "text": sec})
            else:
                paras = [p.strip() for p in sec.split("\n\n") if p.strip()]
                buf = ""
                for p in paras:
                    if buf and len(buf) + len(p) + 2 > 750:
                        chunks.append({"source": doc_title, "text": buf})
                        buf = p
                    else:
                        buf = f"{buf}\n\n{p}".strip() if buf else p
                if buf:
                    chunks.append({"source": doc_title, "text": buf})

    return chunks


def _chunk_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def _embed_texts(texts: List[str], task_type: str) -> Optional[List[List[float]]]:
    api_key = _get_api_key()
    if not api_key or not texts:
        return None

    embed_model = _get_embed_model()
    url = f"{GEMINI_API_BASE}/models/{embed_model}:batchEmbedContents?key={api_key}"
    requests_body = [
        {
            "model": f"models/{embed_model}",
            "content": {"parts": [{"text": t}]},
            "taskType": task_type,
        }
        for t in texts
    ]

    try:
        resp = requests.post(url, json={"requests": requests_body}, timeout=15)
        if resp.status_code != 200:
            logger.warning(f"Gemini embedding status {resp.status_code}: {resp.text[:200]}")
            return None
        data = resp.json()
        embeddings = data.get("embeddings", [])
        if len(embeddings) != len(texts):
            return None
        return [e["values"] for e in embeddings]
    except Exception as exc:
        logger.warning(f"Gemini embedding error (fallback ke lexical): {exc}")
        return None


def _get_kb_embeddings(chunks: List[Dict[str, str]]) -> Optional[np.ndarray]:
    if not chunks:
        return None

    cache: Dict[str, List[float]] = {}
    if os.path.exists(CACHE_PATH):
        try:
            with open(CACHE_PATH, "r", encoding="utf-8") as f:
                cache = json.load(f)
        except Exception:
            cache = {}

    missing_indices: List[int] = []
    missing_texts: List[str] = []
    hashes: List[str] = []

    for i, c in enumerate(chunks):
        h = _chunk_hash(c["text"])
        hashes.append(h)
        if h not in cache:
            missing_indices.append(i)
            missing_texts.append(c["text"])

    if missing_texts:
        vecs = _embed_texts(missing_texts, task_type="RETRIEVAL_DOCUMENT")
        if vecs is None:
            return None
        for idx, vec in zip(missing_indices, vecs):
            cache[hashes[idx]] = vec
        try:
            with open(CACHE_PATH, "w", encoding="utf-8") as f:
                json.dump(cache, f)
        except Exception as exc:
            logger.warning(f"Gagal menyimpan cache embedding: {exc}")

    matrix = np.array([cache[h] for h in hashes], dtype=np.float32)
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    return matrix / norms


def _keyword_retrieve(query: str, chunks: List[Dict[str, str]], top_k: int) -> List[Dict[str, str]]:
    tokens = set(re.findall(r"[a-z0-9]{3,}", query.lower()))
    scored: List[Tuple[int, Dict[str, str]]] = []
    for c in chunks:
        hay = f"{c['source']} {c['text']}".lower()
        score = sum(1 for tok in tokens if tok in hay)
        scored.append((score, c))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [item[1] for item in scored[:top_k]]


def retrieve_context(query: str, top_k: int = 4) -> Tuple[List[Dict[str, str]], str]:
    chunks = _load_chunks()
    if not chunks:
        return [], "empty"

    matrix = _get_kb_embeddings(chunks)
    if matrix is not None:
        q_vecs = _embed_texts([query], task_type="RETRIEVAL_QUERY")
        if q_vecs is not None and len(q_vecs) == 1:
            q_vec = np.array(q_vecs[0], dtype=np.float32)
            q_norm = np.linalg.norm(q_vec)
            if q_norm > 0:
                q_vec = q_vec / q_norm
                sims = matrix @ q_vec
                top_idx = np.argsort(sims)[::-1][:top_k]
                return [chunks[int(i)] for i in top_idx], "vector"

    return _keyword_retrieve(query, chunks, top_k), "keyword"


def _call_openai_compatible(
    base_url: str,
    api_key: str,
    model_name: str,
    system_instruction: str,
    message: str,
    history: Optional[List[Dict[str, str]]],
) -> str:
    messages: List[Dict[str, str]] = [{"role": "system", "content": system_instruction}]
    if history:
        for turn in history[-6:]:
            role = "assistant" if turn.get("role") == "assistant" else "user"
            txt = (turn.get("content") or "").strip()
            if txt:
                messages.append({"role": role, "content": txt})
    messages.append({"role": "user", "content": message.strip()})

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    url = f"{base_url}/chat/completions"
    payload = {
        "model": model_name,
        "messages": messages,
        "temperature": 0.3,
        "max_tokens": 700,
        "stream": False,
    }
    resp = requests.post(url, json=payload, headers=headers, timeout=45)
    if resp.status_code != 200:
        raise RuntimeError(f"AI Router status {resp.status_code}: {resp.text[:250]}")

    body_text = resp.text.strip()
    if "text/event-stream" in (resp.headers.get("Content-Type") or "").lower() or body_text.startswith("data:"):
        parts: List[str] = []
        for raw_line in body_text.splitlines():
            line = raw_line.strip()
            if not line.startswith("data:"):
                continue
            chunk_str = line[5:].strip()
            if not chunk_str or chunk_str == "[DONE]":
                continue
            try:
                chunk = json.loads(chunk_str)
                delta = (chunk.get("choices") or [{}])[0].get("delta", {})
                if isinstance(delta.get("content"), str):
                    parts.append(delta["content"])
            except Exception:
                continue
        return "".join(parts).strip()

    data = resp.json()
    choices = data.get("choices") or []
    if not choices:
        return ""
    return (choices[0].get("message", {}).get("content") or "").strip()


def _call_gemini_direct(
    api_key: str,
    model_name: str,
    system_instruction: str,
    message: str,
    history: Optional[List[Dict[str, str]]],
) -> str:
    contents: List[Dict[str, Any]] = []
    if history:
        for turn in history[-6:]:
            role = "model" if turn.get("role") == "assistant" else "user"
            txt = (turn.get("content") or "").strip()
            if txt:
                contents.append({"role": role, "parts": [{"text": txt}]})
    contents.append({"role": "user", "parts": [{"text": message.strip()}]})

    url = f"{GEMINI_API_BASE}/models/{model_name}:generateContent?key={api_key}"
    payload = {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 700,
        },
    }

    resp = requests.post(url, json=payload, timeout=25)
    if resp.status_code != 200:
        logger.error(f"Gemini generateContent error {resp.status_code}: {resp.text[:300]}")
        raise RuntimeError(f"Gemini API mengembalikan status {resp.status_code}")

    data = resp.json()
    candidates = data.get("candidates") or []
    if not candidates:
        return ""
    parts = candidates[0].get("content", {}).get("parts") or []
    return "".join(p.get("text", "") for p in parts).strip()


def generate_rag_answer(
    message: str,
    history: Optional[List[Dict[str, str]]] = None,
    user_context: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    router_base, router_key, router_model = _get_router_config()
    gemini_key = _get_api_key()
    if not router_base and not gemini_key:
        raise RuntimeError(
            "AI_BASE_URL maupun GEMINI_API_KEY belum dikonfigurasi di ml-service/.env"
        )

    retrieved, mode = retrieve_context(message, top_k=4)
    sources = list(dict.fromkeys(c["source"] for c in retrieved))

    rag_block = "\n\n---\n\n".join(
        f"[Sumber: {c['source']}]\n{c['text']}" for c in retrieved
    )

    dynamic_lines: List[str] = []
    if user_context:
        if user_context.get("name"):
            dynamic_lines.append(f"- Nama pengguna: {user_context['name']}")
        if user_context.get("school_level"):
            dynamic_lines.append(f"- Jenjang/Lembaga: {user_context['school_level']}")
        allergies = user_context.get("allergies") or []
        allergy_other = user_context.get("allergy_other")
        if allergies or allergy_other:
            al_str = ", ".join(str(a) for a in allergies)
            if allergy_other:
                al_str = f"{al_str} ({allergy_other})".strip()
            dynamic_lines.append(f"- Alergi tercatat pengguna: {al_str}")
        else:
            dynamic_lines.append("- Alergi tercatat pengguna: tidak ada")

        today_menu = user_context.get("today_menu")
        if today_menu:
            dynamic_lines.append(f"- Menu MBG hari ini untuk sekolah/SPPG pengguna: {today_menu}")

    dynamic_block = "\n".join(dynamic_lines) if dynamic_lines else "Tidak ada data konteks pengguna."

    system_instruction = (
        "Kamu adalah Asisten Gizi MBG di aplikasi MBG Nutrition.\n"
        "Jawablah dalam bahasa Indonesia yang ramah, ringkas, akurat, dan mudah dipahami siswa/orang tua.\n"
        "Aturan wajib:\n"
        "1. Fokus hanya pada topik Program Makan Bergizi Gratis (MBG), gizi seimbang, AKG, isi piringku, alergi makanan, keamanan pangan, dan menu MBG pengguna.\n"
        "2. Utamakan informasi dari KONTEKS PENGETAHUAN (RAG) dan KONTEKS PENGGUNA di bawah.\n"
        "3. Jika pertanyaan menyangkut menu hari ini atau alergi pengguna dan datanya tersedia di KONTEKS PENGGUNA, jelaskan secara spesifik dan beri peringatan bila ada bahan berpotensi memicu alergi.\n"
        "4. Jika pertanyaan di luar topik MBG/gizi (mis. politik, koding, hiburan), tolak dengan sopan dan arahkan kembali ke topik gizi & MBG.\n"
        "5. Untuk keluhan medis/alergi berat, sarankan berkonsultasi dengan tenaga kesehatan/dokter.\n\n"
        f"=== KONTEKS PENGETAHUAN (RAG) ===\n{rag_block}\n\n"
        f"=== KONTEKS PENGGUNA ===\n{dynamic_block}"
    )

    used_model = router_model if router_base else _get_chat_model()
    answer = ""

    if router_base:
        try:
            answer = _call_openai_compatible(
                router_base,
                router_key,
                router_model,
                system_instruction,
                message,
                history,
            )
        except Exception as exc:
            logger.warning(f"AI Router gagal ({exc}); cek fallback Gemini...")
            if not gemini_key:
                raise RuntimeError(f"AI Router gagal dihubungi: {exc}")
            used_model = _get_chat_model()
            answer = _call_gemini_direct(
                gemini_key,
                used_model,
                system_instruction,
                message,
                history,
            )
    else:
        answer = _call_gemini_direct(
            gemini_key,
            used_model,
            system_instruction,
            message,
            history,
        )

    if not answer:
        answer = "Maaf, saya belum bisa memproses pertanyaan tersebut saat ini. Silakan coba tanyakan hal lain seputar MBG atau gizi."

    return {
        "answer": answer,
        "sources": sources,
        "retrieval_mode": mode,
        "model": used_model,
    }
