"""Porta de provedor de IA + adaptadores (Anthropic e compatível com a API de chat da OpenAI).

STATUS: os formatos de requisição/resposta seguem a documentação pública de cada API e são testados contra um servidor
HTTP local que imita esses formatos. NÃO foram executados contra o serviço real (sem rede/chave no ambiente de construção):
valide com a sua chave antes de liberar (veja docs/AI_ASSISTANT.md).

Formato neutro de mensagens (igual ao da Anthropic): {"role": "user"|"assistant", "content": str | [blocos]} com blocos
{"type": "text", "text"} | {"type": "tool_use", "id", "name", "input"} | {"type": "tool_result", "tool_use_id", "content", "is_error"}.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import Any, Protocol


class ProviderError(Exception):
    """Falha do provedor. `code`: auth | rate_limited | unavailable | bad_request | bad_response."""

    def __init__(self, code: str, message: str = "") -> None:
        super().__init__(message or code)
        self.code = code


@dataclass(frozen=True)
class ToolSpec:
    name: str
    description: str
    schema: dict[str, Any]


@dataclass
class ToolCall:
    id: str
    name: str
    args: dict[str, Any]


@dataclass
class Reply:
    text: str
    tool_calls: list[ToolCall] = field(default_factory=list)


class LLMProvider(Protocol):
    name: str

    def complete(self, *, system: str, messages: list[dict], tools: list[ToolSpec], max_tokens: int) -> Reply: ...


def _post(url: str, headers: dict[str, str], payload: dict, timeout: float) -> dict:
    request = urllib.request.Request(url, data=json.dumps(payload).encode(), method="POST", headers={"Content-Type": "application/json", **headers})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:  # noqa: S310 (URL vem da configuração, validada: https ou localhost)
            raw = response.read(5_000_000)
    except urllib.error.HTTPError as exc:
        code = {400: "bad_request", 401: "auth", 403: "auth", 404: "bad_request", 413: "bad_request", 422: "bad_request", 429: "rate_limited"}.get(exc.code, "unavailable" if exc.code >= 500 or exc.code == 408 else "bad_request")
        raise ProviderError(code, f"HTTP {exc.code}") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise ProviderError("unavailable", "sem resposta do provedor") from exc
    try:
        data = json.loads(raw.decode())
    except ValueError as exc:
        raise ProviderError("bad_response", "resposta não é JSON") from exc
    if not isinstance(data, dict):
        raise ProviderError("bad_response", "resposta inesperada")
    return data


class AnthropicProvider:
    name = "anthropic"

    def __init__(self, api_key: str, model: str, base_url: str = "", timeout: float = 40.0) -> None:
        self.key, self.model, self.base, self.timeout = api_key, model, (base_url or "https://api.anthropic.com").rstrip("/"), timeout

    def complete(self, *, system: str, messages: list[dict], tools: list[ToolSpec], max_tokens: int) -> Reply:
        body = {"model": self.model, "max_tokens": max_tokens, "system": system, "messages": messages,
                "tools": [{"name": t.name, "description": t.description, "input_schema": t.schema} for t in tools]}
        data = _post(f"{self.base}/v1/messages", {"x-api-key": self.key, "anthropic-version": "2023-06-01"}, body, self.timeout)
        text, calls = [], []
        for block in data.get("content") or []:
            if not isinstance(block, dict):
                continue
            if block.get("type") == "text":
                text.append(str(block.get("text", "")))
            elif block.get("type") == "tool_use":
                calls.append(ToolCall(str(block.get("id", "")), str(block.get("name", "")), block["input"] if isinstance(block.get("input"), dict) else {"__invalid__": True}))
        if not text and not calls:
            raise ProviderError("bad_response", "resposta vazia")
        return Reply("\n".join(text).strip(), calls)


def to_openai_messages(system: str, messages: list[dict]) -> list[dict]:
    out: list[dict] = [{"role": "system", "content": system}]
    for m in messages:
        content = m["content"]
        if isinstance(content, str):
            out.append({"role": m["role"], "content": content})
        elif m["role"] == "assistant":
            text = "".join(b.get("text", "") for b in content if b.get("type") == "text")
            calls = [{"id": b["id"], "type": "function", "function": {"name": b["name"], "arguments": json.dumps(b.get("input", {}), ensure_ascii=False)}} for b in content if b.get("type") == "tool_use"]
            msg: dict[str, Any] = {"role": "assistant", "content": text or None}
            if calls:
                msg["tool_calls"] = calls
            out.append(msg)
        else:
            for b in content:
                if b.get("type") == "tool_result":
                    out.append({"role": "tool", "tool_call_id": b["tool_use_id"], "content": str(b.get("content", ""))})
            text = "".join(b.get("text", "") for b in content if b.get("type") == "text")
            if text:
                out.append({"role": "user", "content": text})
    return out


class OpenAICompatProvider:
    """API de chat da OpenAI e servidores compatíveis (OpenRouter, vLLM, Ollama, etc.) via AI_BASE_URL."""

    name = "openai"

    def __init__(self, api_key: str, model: str, base_url: str = "", timeout: float = 40.0) -> None:
        self.key, self.model, self.base, self.timeout = api_key, model, (base_url or "https://api.openai.com/v1").rstrip("/"), timeout

    def complete(self, *, system: str, messages: list[dict], tools: list[ToolSpec], max_tokens: int) -> Reply:
        body = {"model": self.model, "max_tokens": max_tokens, "messages": to_openai_messages(system, messages),
                "tools": [{"type": "function", "function": {"name": t.name, "description": t.description, "parameters": t.schema}} for t in tools]}
        data = _post(f"{self.base}/chat/completions", {"Authorization": f"Bearer {self.key}"}, body, self.timeout)
        try:
            message = data["choices"][0]["message"]
        except (KeyError, IndexError, TypeError) as exc:
            raise ProviderError("bad_response", "sem choices") from exc
        calls = []
        for c in message.get("tool_calls") or []:
            fn = c.get("function") or {}
            try:
                args = json.loads(fn.get("arguments") or "{}")
            except ValueError:
                args = {"__invalid__": True}
            calls.append(ToolCall(str(c.get("id", "")), str(fn.get("name", "")), args if isinstance(args, dict) else {"__invalid__": True}))
        text = (message.get("content") or "").strip()
        if not text and not calls:
            raise ProviderError("bad_response", "resposta vazia")
        return Reply(text, calls)


def build_provider(settings: Any) -> LLMProvider | None:
    if settings.ai_provider == "anthropic":
        return AnthropicProvider(settings.ai_api_key, settings.ai_model, settings.ai_base_url, settings.ai_timeout_s)
    if settings.ai_provider == "openai":
        return OpenAICompatProvider(settings.ai_api_key, settings.ai_model, settings.ai_base_url, settings.ai_timeout_s)
    return None
