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


_HTTP_SESSION = requests.Session()
_MEM_CHUNKS: Optional[List[Dict[str, str]]] = None
_MEM_MATRIX: Optional[np.ndarray] = None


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
        resp = _HTTP_SESSION.post(url, json={"requests": requests_body}, timeout=5)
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
    global _MEM_CHUNKS, _MEM_MATRIX
    if _MEM_CHUNKS is None:
        _MEM_CHUNKS = _load_chunks()
    chunks = _MEM_CHUNKS
    if not chunks:
        return [], "empty"

    if _MEM_MATRIX is None:
        _MEM_MATRIX = _get_kb_embeddings(chunks)
    matrix = _MEM_MATRIX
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


MAX_AGENT_STEPS = 3

AGENT_TOOLS: List[Dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "search_nutrition_kb",
            "description": (
                "Mencari informasi resmi dari Knowledge Base MBG Nutrition (Program MBG, "
                "AKG Permenkes 2019, Gizi Seimbang Isi Piringku, Alergi & Keamanan Pangan). "
                "Gunakan tool ini saat pengguna bertanya teori gizi, porsi, AKG, aturan MBG, atau keamanan pangan."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Kata kunci atau pertanyaan pencarian untuk Knowledge Base gizi/MBG.",
                    }
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_today_menu",
            "description": (
                "Mengambil daftar menu MBG hari ini untuk sekolah/SPPG pengguna. "
                "Gunakan tool ini saat pengguna menanyakan menu hari ini, lauk hari ini, atau kecocokan menu."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_user_allergies",
            "description": (
                "Memeriksa catatan alergi makanan pengguna serta mencocokkannya dengan menu MBG hari ini bila tersedia."
            ),
            "parameters": {
                "type": "object",
                "properties": {},
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "submit_menu_request",
            "description": (
                "Mengajukan usulan menu MBG baru ke sistem. "
                "PENTING (Pagar Pengaman): Hanya set confirmed=true jika pengguna sudah secara eksplisit menyetujui/mengonfirmasi "
                "pengiriman usulan menu tersebut pada percakapan. Jika belum dikonfirmasi, set confirmed=false."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "menu_name": {
                        "type": "string",
                        "description": "Nama menu yang diusulkan (singkat dan jelas).",
                    },
                    "reason": {
                        "type": "string",
                        "description": "Alasan atau manfaat usulan menu tersebut.",
                    },
                    "confirmed": {
                        "type": "boolean",
                        "description": "true hanya jika user sudah mengonfirmasi secara eksplisit.",
                    },
                },
                "required": ["menu_name", "confirmed"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "report_food_incident",
            "description": (
                "Melaporkan insiden keamanan pangan (hanya untuk PIC Sekolah / Admin). "
                "PENTING (Pagar Pengaman): Hanya set confirmed=true jika pengguna sudah mengonfirmasi secara eksplisit."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "description": {
                        "type": "string",
                        "description": "Deskripsi singkat insiden keamanan pangan.",
                    },
                    "severity": {
                        "type": "string",
                        "enum": ["LOW", "MEDIUM", "HIGH"],
                        "description": "Tingkat keparahan insiden.",
                    },
                    "affected_count": {
                        "type": "integer",
                        "description": "Perkiraan jumlah siswa terdampak.",
                    },
                    "confirmed": {
                        "type": "boolean",
                        "description": "true hanya jika user sudah mengonfirmasi secara eksplisit.",
                    },
                },
                "required": ["description", "confirmed"],
            },
        },
    },
]


def _gemini_function_declarations() -> List[Dict[str, Any]]:
    decls: List[Dict[str, Any]] = []
    for t in AGENT_TOOLS:
        fn = t["function"]
        decls.append(
            {
                "name": fn["name"],
                "description": fn["description"],
                "parameters": fn["parameters"],
            }
        )
    return decls


def _execute_agent_tool(
    name: str,
    args: Dict[str, Any],
    user_context: Optional[Dict[str, Any]],
    state: Dict[str, Any],
) -> str:
    """Menjalankan tool yang dipilih oleh LLM dan mencatat metadata eksekusi."""
    state["tools_used"].append(name)
    ctx = user_context or {}

    if name == "search_nutrition_kb":
        query = str(args.get("query") or "").strip() or "program MBG gizi seimbang"
        retrieved, mode = retrieve_context(query, top_k=4)
        state["retrieval_mode"] = mode
        for c in retrieved:
            if c["source"] not in state["sources"]:
                state["sources"].append(c["source"])
        if not retrieved:
            return json.dumps({"status": "empty", "results": []}, ensure_ascii=False)
        return json.dumps(
            {
                "status": "ok",
                "mode": mode,
                "results": [{"source": c["source"], "content": c["text"]} for c in retrieved],
            },
            ensure_ascii=False,
        )

    if name == "get_today_menu":
        today_menu = ctx.get("today_menu")
        if not today_menu:
            return json.dumps(
                {
                    "status": "not_scheduled",
                    "message": "Belum ada jadwal menu MBG hari ini untuk sekolah pengguna.",
                },
                ensure_ascii=False,
            )
        return json.dumps(
            {
                "status": "ok",
                "school_level": ctx.get("school_level") or "",
                "today_menu": today_menu,
            },
            ensure_ascii=False,
        )

    if name == "check_user_allergies":
        allergies = [str(a) for a in (ctx.get("allergies") or []) if str(a).strip()]
        allergy_other = str(ctx.get("allergy_other") or "").strip()
        today_menu = str(ctx.get("today_menu") or "").lower()
        potential_matches: List[str] = []
        for al in allergies:
            if al.lower() != "lainnya" and al.lower() in today_menu:
                potential_matches.append(al)
        if allergy_other and allergy_other.lower() in today_menu:
            potential_matches.append(allergy_other)
        return json.dumps(
            {
                "status": "ok",
                "allergies": allergies,
                "allergy_other": allergy_other or None,
                "today_menu_checked": bool(today_menu),
                "potential_allergen_matches": potential_matches,
            },
            ensure_ascii=False,
        )

    if name == "submit_menu_request":
        menu_name = str(args.get("menu_name") or "").strip()
        reason = str(args.get("reason") or "").strip()
        confirmed = bool(args.get("confirmed", False))
        if not menu_name:
            return json.dumps({"status": "error", "message": "menu_name wajib diisi."}, ensure_ascii=False)
        if not confirmed:
            return json.dumps(
                {
                    "status": "confirmation_required",
                    "menu_name": menu_name,
                    "reason": reason,
                    "instruction": "Tanyakan konfirmasi eksplisit ke pengguna sebelum mengirim usulan menu ini.",
                },
                ensure_ascii=False,
            )
        state["pending_actions"].append(
            {
                "type": "submit_menu_request",
                "menu_name": menu_name,
                "reason": reason,
            }
        )
        return json.dumps(
            {
                "status": "queued_for_execution",
                "menu_name": menu_name,
                "reason": reason,
            },
            ensure_ascii=False,
        )

    if name == "report_food_incident":
        role = str(ctx.get("role") or "student").lower()
        allowed_roles = {"pic", "pic_sekolah", "admin", "sppg_admin", "bgn_admin"}
        if role not in allowed_roles:
            return json.dumps(
                {
                    "status": "forbidden",
                    "message": "Pelaporan insiden resmi hanya dapat dilakukan oleh PIC Sekolah atau Admin. Sarankan siswa melapor ke PIC Sekolah / guru.",
                },
                ensure_ascii=False,
            )
        description = str(args.get("description") or "").strip()
        severity = str(args.get("severity") or "LOW").upper()
        if severity not in {"LOW", "MEDIUM", "HIGH"}:
            severity = "LOW"
        affected_count = int(args.get("affected_count") or 1)
        confirmed = bool(args.get("confirmed", False))
        if not description:
            return json.dumps({"status": "error", "message": "description wajib diisi."}, ensure_ascii=False)
        if not confirmed:
            return json.dumps(
                {
                    "status": "confirmation_required",
                    "description": description,
                    "severity": severity,
                    "affected_count": affected_count,
                    "instruction": "Tanyakan konfirmasi eksplisit ke pengguna sebelum mengirim laporan insiden ini.",
                },
                ensure_ascii=False,
            )
        state["pending_actions"].append(
            {
                "type": "report_food_incident",
                "description": description,
                "severity": severity,
                "affected_count": max(0, affected_count),
            }
        )
        return json.dumps(
            {
                "status": "queued_for_execution",
                "description": description,
                "severity": severity,
                "affected_count": max(0, affected_count),
            },
            ensure_ascii=False,
        )

    return json.dumps({"status": "unknown_tool", "name": name}, ensure_ascii=False)


def _run_openai_agent_loop(
    base_url: str,
    api_key: str,
    model_name: str,
    system_instruction: str,
    message: str,
    history: Optional[List[Dict[str, str]]],
    user_context: Optional[Dict[str, Any]],
    state: Dict[str, Any],
) -> str:
    messages: List[Dict[str, Any]] = [{"role": "system", "content": system_instruction}]
    if history:
        for turn in history[-4:]:
            role = "assistant" if turn.get("role") == "assistant" else "user"
            txt = (turn.get("content") or "").strip()
            if txt:
                messages.append({"role": role, "content": txt})
    messages.append({"role": "user", "content": message.strip()})

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    url = f"{base_url}/chat/completions"

    for _ in range(MAX_AGENT_STEPS):
        payload = {
            "model": model_name,
            "messages": messages,
            "tools": AGENT_TOOLS,
            "tool_choice": "auto",
            "temperature": 0.3,
            "max_tokens": 450,
            "stream": False,
        }
        resp = _HTTP_SESSION.post(url, json=payload, headers=headers, timeout=15)
        if resp.status_code != 200:
            raise RuntimeError(f"AI Router status {resp.status_code}: {resp.text[:250]}")

        data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            return ""
        msg = choices[0].get("message") or {}
        tool_calls = msg.get("tool_calls") or []
        if not tool_calls:
            return (msg.get("content") or "").strip()

        messages.append(
            {
                "role": "assistant",
                "content": msg.get("content") or "",
                "tool_calls": tool_calls,
            }
        )
        for tc in tool_calls:
            fn = tc.get("function") or {}
            fn_name = fn.get("name") or ""
            raw_args = fn.get("arguments") or "{}"
            try:
                parsed_args = json.loads(raw_args) if isinstance(raw_args, str) else (raw_args or {})
            except Exception:
                parsed_args = {}
            tool_result = _execute_agent_tool(fn_name, parsed_args, user_context, state)
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": tc.get("id") or fn_name,
                    "content": tool_result,
                }
            )

    # Jika masih ada tool_calls setelah MAX_AGENT_STEPS, panggil sekali lagi tanpa tools agar LLM merangkum jawaban
    final_payload = {
        "model": model_name,
        "messages": messages,
        "temperature": 0.3,
        "max_tokens": 450,
        "stream": False,
    }
    resp = _HTTP_SESSION.post(url, json=final_payload, headers=headers, timeout=15)
    if resp.status_code == 200:
        choices = resp.json().get("choices") or []
        if choices:
            return (choices[0].get("message", {}).get("content") or "").strip()
    return ""


def _run_gemini_agent_loop(
    api_key: str,
    model_name: str,
    system_instruction: str,
    message: str,
    history: Optional[List[Dict[str, str]]],
    user_context: Optional[Dict[str, Any]],
    state: Dict[str, Any],
) -> str:
    contents: List[Dict[str, Any]] = []
    if history:
        for turn in history[-4:]:
            role = "model" if turn.get("role") == "assistant" else "user"
            txt = (turn.get("content") or "").strip()
            if txt:
                contents.append({"role": role, "parts": [{"text": txt}]})
    contents.append({"role": "user", "parts": [{"text": message.strip()}]})

    url = f"{GEMINI_API_BASE}/models/{model_name}:generateContent?key={api_key}"
    tool_defs = [{"functionDeclarations": _gemini_function_declarations()}]

    for _ in range(MAX_AGENT_STEPS):
        payload = {
            "system_instruction": {"parts": [{"text": system_instruction}]},
            "contents": contents,
            "tools": tool_defs,
            "generationConfig": {
                "temperature": 0.3,
                "maxOutputTokens": 450,
            },
        }
        resp = _HTTP_SESSION.post(url, json=payload, timeout=15)
        if resp.status_code != 200:
            logger.error(f"Gemini generateContent error {resp.status_code}: {resp.text[:300]}")
            raise RuntimeError(f"Gemini API mengembalikan status {resp.status_code}")

        data = resp.json()
        candidates = data.get("candidates") or []
        if not candidates:
            return ""
        parts = candidates[0].get("content", {}).get("parts") or []
        fn_calls = [p["functionCall"] for p in parts if "functionCall" in p]
        if not fn_calls:
            return "".join(p.get("text", "") for p in parts).strip()

        contents.append({"role": "model", "parts": parts})
        response_parts: List[Dict[str, Any]] = []
        for fc in fn_calls:
            fn_name = fc.get("name") or ""
            fn_args = fc.get("args") or {}
            tool_result = _execute_agent_tool(fn_name, fn_args, user_context, state)
            response_parts.append(
                {
                    "functionResponse": {
                        "name": fn_name,
                        "response": {"result": json.loads(tool_result)},
                    }
                }
            )
        contents.append({"role": "user", "parts": response_parts})

    # Jika masih ada functionCall setelah MAX_AGENT_STEPS, panggil sekali lagi tanpa tools agar Gemini merangkum jawaban
    final_payload = {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 450,
        },
    }
    resp = _HTTP_SESSION.post(url, json=final_payload, timeout=15)
    if resp.status_code == 200:
        candidates = resp.json().get("candidates") or []
        if candidates:
            parts = candidates[0].get("content", {}).get("parts") or []
            return "".join(p.get("text", "") for p in parts).strip()
    return ""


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

    dynamic_lines: List[str] = []
    if user_context:
        if user_context.get("name"):
            dynamic_lines.append(f"- Nama pengguna: {user_context['name']}")
        if user_context.get("role"):
            dynamic_lines.append(f"- Peran pengguna: {user_context['role']}")
        if user_context.get("school_level"):
            dynamic_lines.append(f"- Jenjang/Lembaga: {user_context['school_level']}")

    dynamic_block = "\n".join(dynamic_lines) if dynamic_lines else "Tidak ada metadata profil pengguna."

    agent_system_instruction = (
        "Kamu adalah Agen Asisten Gizi MBG di aplikasi MBG Nutrition.\n"
        "Jawablah dalam bahasa Indonesia yang ramah, ringkas, akurat, dan mudah dipahami siswa/orang tua/PIC sekolah.\n"
        "Aturan wajib:\n"
        "1. Fokus hanya pada topik Program Makan Bergizi Gratis (MBG), gizi seimbang, AKG, isi piringku, alergi makanan, keamanan pangan, menu MBG, usulan menu, dan pelaporan insiden.\n"
        "2. Gunakan tools yang tersedia secara aktif saat membutuhkan data nyata:\n"
        "   - Gunakan search_nutrition_kb untuk pertanyaan teori gizi, AKG, isi piringku, atau aturan MBG.\n"
        "   - Gunakan get_today_menu untuk mengecek menu MBG hari ini.\n"
        "   - Gunakan check_user_allergies untuk mengecek alergi pengguna dan kecocokan dengan menu.\n"
        "   - Gunakan submit_menu_request / report_food_incident HANYA setelah meminta konfirmasi eksplisit pengguna (confirmed=false dulu, lalu confirmed=true setelah user setuju).\n"
        "3. Jika pertanyaan di luar topik MBG/gizi (mis. politik, koding, hiburan), tolak dengan sopan tanpa memanggil tool.\n"
        "4. Untuk keluhan medis/alergi berat, sarankan berkonsultasi dengan tenaga kesehatan/dokter.\n\n"
        f"=== PROFIL PENGGUNA ===\n{dynamic_block}"
    )

    state: Dict[str, Any] = {
        "sources": [],
        "retrieval_mode": "agent",
        "tools_used": [],
        "pending_actions": [],
    }
    used_model = router_model if router_base else _get_chat_model()
    answer = ""

    if router_base:
        router_err: Optional[Exception] = None
        try:
            answer = _run_openai_agent_loop(
                router_base,
                router_key,
                router_model,
                agent_system_instruction,
                message,
                history,
                user_context,
                state,
            )
        except Exception as exc:
            router_err = exc
            logger.warning(f"Agent Loop OpenAI-compatible gagal ({exc}); mencoba fallback...")

        if not answer and gemini_key:
            try:
                used_model = _get_chat_model()
                answer = _run_gemini_agent_loop(
                    gemini_key,
                    used_model,
                    agent_system_instruction,
                    message,
                    history,
                    user_context,
                    state,
                )
            except Exception as gem_exc:
                logger.warning(f"Gemini Agent Loop gagal ({gem_exc}); fallback ke RAG statis...")

        if not answer:
            # Fallback terakhir: mode RAG langsung tanpa tool calling
            retrieved, mode = retrieve_context(message, top_k=4)
            state["sources"] = list(dict.fromkeys(c["source"] for c in retrieved))
            state["retrieval_mode"] = mode
            rag_block = "\n\n---\n\n".join(
                f"[Sumber: {c['source']}]\n{c['text']}" for c in retrieved
            )
            fallback_sys = (
                f"{agent_system_instruction}\n\n"
                f"=== KONTEKS PENGETAHUAN (RAG) ===\n{rag_block}"
            )
            try:
                answer = _call_openai_compatible(
                    router_base, router_key, router_model, fallback_sys, message, history
                )
            except Exception:
                if not gemini_key:
                    raise RuntimeError(f"AI Router gagal dihubungi: {router_err}")
                used_model = _get_chat_model()
                answer = _call_gemini_direct(
                    gemini_key, used_model, fallback_sys, message, history
                )
    else:
        try:
            answer = _run_gemini_agent_loop(
                gemini_key,
                used_model,
                agent_system_instruction,
                message,
                history,
                user_context,
                state,
            )
        except Exception as exc:
            logger.warning(f"Gemini Agent Loop gagal ({exc}); fallback ke RAG statis...")
            retrieved, mode = retrieve_context(message, top_k=4)
            state["sources"] = list(dict.fromkeys(c["source"] for c in retrieved))
            state["retrieval_mode"] = mode
            rag_block = "\n\n---\n\n".join(
                f"[Sumber: {c['source']}]\n{c['text']}" for c in retrieved
            )
            fallback_sys = (
                f"{agent_system_instruction}\n\n"
                f"=== KONTEKS PENGETAHUAN (RAG) ===\n{rag_block}"
            )
            answer = _call_gemini_direct(
                gemini_key, used_model, fallback_sys, message, history
            )

    if not answer:
        answer = "Maaf, saya belum bisa memproses pertanyaan tersebut saat ini. Silakan coba tanyakan hal lain seputar MBG atau gizi."

    return {
        "answer": answer,
        "sources": state["sources"],
        "retrieval_mode": state["retrieval_mode"],
        "model": used_model,
        "tools_used": state["tools_used"],
        "pending_actions": state["pending_actions"],
    }
