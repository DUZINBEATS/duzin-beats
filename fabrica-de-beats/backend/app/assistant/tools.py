"""Ferramentas do assistente = as MESMAS operações reais da aplicação (validadas, versionadas, com dono e plano checados).

O modelo só PROPÕE; `prepare` valida a proposta (dono, projeto, argumentos) sem alterar nada; `execute` roda SÓ depois da
autorização explícita do usuário, pelos serviços de sempre (BoxService/BenchService).
"""
from __future__ import annotations

import uuid
from typing import Any

from app.assistant.provider import ToolCall, ToolSpec
from app.errors import AppError
from app.music import generation as gen_mod
from app.music import ops as ops_mod
from app.music.document import GROUPS, ROLE_GROUP, DocumentError
from app.music.fx_specs import EFFECT_SPECS
from app.music.instruments import BUILTIN

_BOX = {"type": "string", "description": "id da Beat Box, copiado do CONTEXTO"}
_TRACK = {"type": "string", "description": "id da faixa, copiado do CONTEXTO"}
_FX = {"type": "array", "maxItems": 8, "items": {"type": "object", "required": ["type"], "properties": {"type": {"type": "string", "enum": sorted(EFFECT_SPECS)}, "bypass": {"type": "boolean"}, "params": {"type": "object"}}}}
_NOTES = {"type": "array", "maxItems": 400, "items": {"type": "object", "required": ["s", "d", "p", "v"], "properties": {"s": {"type": "number", "minimum": 0}, "d": {"type": "number", "exclusiveMinimum": 0}, "p": {"type": "integer", "minimum": 0, "maximum": 127}, "v": {"type": "integer", "minimum": 1, "maximum": 127}}}}
_PITCHED = ["bass", "harmony", "melody"]


def _t(name: str, description: str, props: dict, required: list[str]) -> ToolSpec:
    return ToolSpec(name, description, {"type": "object", "properties": props, "required": required, "additionalProperties": False})


TOOL_LIST: list[ToolSpec] = [
    _t("set_bpm", "Muda o andamento (BPM) da caixa.", {"box_id": _BOX, "bpm": {"type": "number", "minimum": 40, "maximum": 220}}, ["box_id", "bpm"]),
    _t("set_swing", "Ajusta o swing/ginga (0 = reto; 0,1 a 0,25 é o usual).", {"box_id": _BOX, "swing": {"type": "number", "minimum": 0, "maximum": 0.5}}, ["box_id", "swing"]),
    _t("transpose", "Transpõe baixo/harmonia/melodia em semitons (muda o tom).", {"box_id": _BOX, "semitones": {"type": "integer", "minimum": -12, "maximum": 12}, "groups": {"type": "array", "items": {"type": "string", "enum": _PITCHED}}}, ["box_id", "semitones"]),
    _t("swap_instrument", "Troca o instrumento de uma faixa mantendo as notas.", {"box_id": _BOX, "track_id": _TRACK, "ref": {"type": "string", "description": "ref do instrumento, da lista do CONTEXTO"}}, ["box_id", "track_id", "ref"]),
    _t("set_mixer", "Ajusta o canal de uma faixa: volume em dB, pan, mudo, solo.", {"box_id": _BOX, "track_id": _TRACK, "volume_db": {"type": "number", "minimum": -60, "maximum": 12}, "pan": {"type": "number", "minimum": -1, "maximum": 1}, "mute": {"type": "boolean"}, "solo": {"type": "boolean"}}, ["box_id", "track_id"]),
    _t("set_effects", "Define a cadeia de efeitos de uma faixa (substitui a anterior).", {"box_id": _BOX, "track_id": _TRACK, "effects": _FX}, ["box_id", "track_id", "effects"]),
    _t("set_master", "Ajusta o volume e/ou os efeitos do master.", {"box_id": _BOX, "volume_db": {"type": "number", "minimum": -60, "maximum": 6}, "effects": _FX}, ["box_id"]),
    _t("set_notes", "Reescreve TODAS as notas de uma faixa (use para viradas, melodias e variações). Notas em batidas; 1 compasso = 4 batidas.", {"box_id": _BOX, "track_id": _TRACK, "notes": _NOTES}, ["box_id", "track_id", "notes"]),
    _t("add_track", "Adiciona uma faixa nova (instrumento extra) com notas opcionais.", {"box_id": _BOX, "role": {"type": "string", "enum": sorted(ROLE_GROUP)}, "name": {"type": "string", "maxLength": 40}, "ref": {"type": "string"}, "group": {"type": "string", "enum": list(GROUPS)}, "notes": _NOTES}, ["box_id", "role", "name", "ref"]),
    _t("remove_track", "Remove uma faixa da caixa (dá para desfazer).", {"box_id": _BOX, "track_id": _TRACK}, ["box_id", "track_id"]),
    _t("rename_box", "Renomeia a caixa.", {"box_id": _BOX, "name": {"type": "string", "maxLength": 80}}, ["box_id", "name"]),
    _t("regenerate_group", "Refaz as notas de um grupo inteiro (bateria, percussão, baixo, harmonia ou melodia) com a mesma harmonia e andamento.", {"box_id": _BOX, "group": {"type": "string", "enum": list(GROUPS)}}, ["box_id", "group"]),
    _t("regenerate_box", "Gera uma nova composição COMPLETA para a caixa (consome 1 crédito de nova versão; o histórico guarda a anterior).", {"box_id": _BOX}, ["box_id"]),
    _t("combine_parts", "Cria uma caixa NOVA combinando partes de caixas existentes (as originais não mudam).", {"name": {"type": "string", "maxLength": 80}, "sources": {"type": "array", "minItems": 1, "maxItems": 4, "items": {"type": "object", "required": ["box_id", "groups"], "properties": {"box_id": _BOX, "groups": {"type": "array", "minItems": 1, "items": {"type": "string", "enum": list(GROUPS)}}}}}}, ["name", "sources"]),
    _t("undo", "Desfaz a última alteração da caixa.", {"box_id": _BOX}, ["box_id"]),
    _t("redo", "Refaz a alteração desfeita da caixa.", {"box_id": _BOX}, ["box_id"]),
]
TOOLS: dict[str, ToolSpec] = {t.name: t for t in TOOL_LIST}
DESTRUCTIVE = {"set_notes", "remove_track", "regenerate_box", "regenerate_group", "combine_parts"}
_OP_TOOLS = {"set_bpm": "set_bpm", "set_swing": "set_swing", "transpose": "transpose", "swap_instrument": "swap_instrument", "set_mixer": "set_mixer", "set_effects": "set_effects",
             "set_master": "set_master", "set_notes": "set_notes", "add_track": "add_track", "remove_track": "remove_track", "rename_box": "rename"}
_ALLOWED = {"set_bpm": {"box_id", "bpm"}, "set_swing": {"box_id", "swing"}, "transpose": {"box_id", "semitones", "groups"}, "swap_instrument": {"box_id", "track_id", "ref"},
            "set_mixer": {"box_id", "track_id", "volume_db", "pan", "mute", "solo"}, "set_effects": {"box_id", "track_id", "effects"}, "set_master": {"box_id", "volume_db", "effects"},
            "set_notes": {"box_id", "track_id", "notes"}, "add_track": {"box_id", "role", "name", "ref", "group", "notes"}, "remove_track": {"box_id", "track_id"}, "rename_box": {"box_id", "name"},
            "regenerate_group": {"box_id", "group"}, "regenerate_box": {"box_id"}, "combine_parts": {"name", "sources"}, "undo": {"box_id"}, "redo": {"box_id"}}


class ToolRuntime:
    def __init__(self, boxes: Any, bench: Any) -> None:
        self.boxes, self.bench = boxes, bench

    # ------------------------------------------------------------------ proposta (não altera nada)
    def _box(self, principal: Any, project_id: uuid.UUID, raw: Any) -> Any:
        box = self.boxes.load(principal, uuid.UUID(str(raw)))  # 404 para caixa alheia/inexistente (ex.: id inventado ou injetado)
        if box.project_id != project_id:
            raise ValueError("outra pasta de projeto")
        return box

    def _label(self, box: Any) -> str:
        return f"Caixa {box.slot}" if box.slot else f"“{box.name}”"

    def prepare(self, principal: Any, project_id: uuid.UUID, call: ToolCall) -> dict | None:
        """Devolve {tool, args, summary, destructive} se a proposta é válida e do usuário; senão None (descartada)."""
        try:
            return self._prepare(principal, project_id, call)
        except (AppError, DocumentError, ops_mod.OpError, gen_mod.GenerationError, KeyError, ValueError, TypeError):
            return None

    def _prepare(self, principal: Any, project_id: uuid.UUID, call: ToolCall) -> dict | None:
        name, args = call.name, call.args
        if name not in TOOLS or not isinstance(args, dict) or args.get("__invalid__") or set(args) - _ALLOWED[name]:
            return None
        if name == "combine_parts":
            sources = args.get("sources")
            if not isinstance(sources, list) or not 1 <= len(sources) <= 4 or not isinstance(args.get("name"), str):
                return None
            parts = []
            for s in sources:
                box = self._box(principal, project_id, s.get("box_id"))
                groups = s.get("groups")
                have = {t["group"] for t in self.boxes.version(box).document["tracks"]}
                if not isinstance(groups, list) or not groups or any(g not in GROUPS or g not in have for g in groups):
                    return None
                parts.append(f"{', '.join(groups)} da {self._label(box)}")
            return {"tool": name, "args": {"name": args["name"][:80], "sources": [{"box_id": str(s["box_id"]), "groups": list(s["groups"])} for s in sources]},
                    "summary": f"Criar uma caixa nova “{args['name'][:80]}” com: " + "; ".join(parts) + ". As caixas originais não mudam.", "destructive": False}
        box = self._box(principal, project_id, args.get("box_id"))
        doc = self.boxes.version(box).document
        label, tracks = self._label(box), {t["id"]: t for t in doc["tracks"]}
        clean = {**args, "box_id": str(box.id)}
        if name in _OP_TOOLS:
            op_args = {k: v for k, v in clean.items() if k != "box_id"}
            if name == "rename_box" and not isinstance(op_args.get("name"), str):
                return None
            self.boxes._op_call(principal, _OP_TOOLS[name], op_args, doc)  # noqa: SLF001 (ensaio: valida sem gravar)
        elif name == "regenerate_group":
            gen_mod.regenerate_group(doc, args.get("group"), 1)
        elif name == "regenerate_box":
            gen_mod.regenerate_box(doc, 1)
        elif name in ("undo", "redo"):
            view = self.boxes.view(principal, box.id)
            if not view["can_undo" if name == "undo" else "can_redo"]:
                return None
        else:
            return None
        track = tracks.get(args.get("track_id", ""), {})
        tname = track.get("name", "faixa")
        summary = {
            "set_bpm": lambda: f"Mudar o andamento da {label} para {float(args['bpm']):g} BPM",
            "set_swing": lambda: f"Ajustar o swing da {label} para {round(float(args['swing']) * 100)}%",
            "transpose": lambda: f"Transpor a {label} em {int(args['semitones']):+d} semitons" + (f" ({', '.join(args['groups'])})" if args.get("groups") else ""),
            "swap_instrument": lambda: f"Trocar o instrumento de “{tname}” ({label}) por {BUILTIN[args['ref']].name if args['ref'] in BUILTIN else args['ref']}",
            "set_mixer": lambda: f"Ajustar o canal “{tname}” ({label}): " + ", ".join(f"{k.replace('volume_db', 'volume')} {v:g}{' dB' if k == 'volume_db' else ''}" if isinstance(v, (int, float)) and not isinstance(v, bool) else f"{k} {'ligado' if v else 'desligado'}" for k, v in args.items() if k not in ("box_id", "track_id")),
            "set_effects": lambda: f"Definir os efeitos de “{tname}” ({label}): " + (", ".join(e["type"] for e in args["effects"]) or "nenhum"),
            "set_master": lambda: f"Ajustar o master da {label}" + (f": volume {args['volume_db']:g} dB" if "volume_db" in args else ""),
            "set_notes": lambda: f"Reescrever as notas de “{tname}” ({label}) com {len(args['notes'])} notas (a versão anterior fica no histórico)",
            "add_track": lambda: f"Adicionar a faixa “{args['name']}” ({args['role']}) à {label}",
            "remove_track": lambda: f"Remover a faixa “{tname}” da {label} (dá para desfazer)",
            "rename_box": lambda: f"Renomear a {label} para “{args['name'][:80]}”",
            "regenerate_group": lambda: f"Refazer o grupo {args['group']} da {label} (nova variação com a mesma harmonia)",
            "regenerate_box": lambda: f"Gerar uma nova composição completa para a {label} (usa 1 crédito de nova versão)",
            "undo": lambda: f"Desfazer a última alteração da {label}", "redo": lambda: f"Refazer a alteração desfeita da {label}",
        }[name]()
        return {"tool": name, "args": clean, "summary": summary[:300], "destructive": name in DESTRUCTIVE}

    # ------------------------------------------------------------------ execução (só após a autorização do usuário)
    def execute(self, principal: Any, project_id: uuid.UUID, tool: str, args: dict, ctx: Any) -> dict:
        if tool == "combine_parts":
            result = self.bench.combine(principal, project_id, args["sources"], args["name"], None, None, ctx)
            result.pop("report", None)
            result.pop("project", None)
            return result
        box_id = self._box(principal, project_id, args["box_id"]).id  # revalida dono e projeto no momento de aplicar
        if tool in _OP_TOOLS:
            return self.boxes.apply_op(principal, box_id, _OP_TOOLS[tool], {k: v for k, v in args.items() if k != "box_id"}, ctx)
        if tool == "regenerate_group":
            return self.boxes.regenerate_part(principal, box_id, args["group"], None, ctx)
        if tool == "regenerate_box":
            return self.boxes.regenerate_whole(principal, box_id, None, None, ctx)
        if tool == "undo":
            return self.boxes.undo(principal, box_id, ctx)
        if tool == "redo":
            return self.boxes.redo(principal, box_id, ctx)
        raise ValueError("ferramenta desconhecida")
