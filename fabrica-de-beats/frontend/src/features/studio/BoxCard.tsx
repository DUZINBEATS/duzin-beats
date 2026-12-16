import { Button } from "../../components/ui/ui";
import { boxKey, usePlayer } from "../../hooks/usePlayer";
import type { BoxSummary } from "../../types/api";
import { PROFILE_LABELS, STYLE_LABELS, bpmLabel, clock, keyLabel, slotOf } from "../../utils/format";
import { Waveform } from "./Waveform";

export function BoxCard({ box, selected, onSelect, onDuplicate, onDelete, onRegenerate }: { box: BoxSummary; selected: boolean; onSelect: () => void; onDuplicate: () => void; onDelete: () => void; onRegenerate?: () => void }) {
  const player = usePlayer();
  const key = boxKey(box.id, box.head_number);
  const active = player.key === key;
  const slot = slotOf(box);
  const title = box.slot ? `Caixa ${box.slot}` : box.origin === "combined" ? "Combinação" : "Cópia";
  const progress = active && player.duration > 0 ? player.time / player.duration : 0;
  return (
    <article className={`box${selected ? " selected" : ""}`} data-slot={slot} aria-label={`${title}: ${box.name}`}>
      <header className="box-head">
        <span className="box-num" aria-hidden="true">{box.slot ?? (box.origin === "combined" ? "+" : "=")}</span>
        <div><h3>{title}</h3><p>{PROFILE_LABELS[box.profile] ?? box.profile}</p></div>
      </header>
      <p className="box-name">{box.name}</p>
      <ul className="chips" aria-label="Características">
        <li>{STYLE_LABELS[box.style] ?? box.style}</li><li>{bpmLabel(box.bpm)}</li><li>{keyLabel(box.key)}</li><li>{box.length_bars} compassos</li><li>{box.tracks.length} faixas</li>
      </ul>
      {box.audio ? <Waveform peaks={box.audio.peaks} progress={progress} label={`Forma de onda da ${title.toLowerCase()}`} /> : <div className="wave wave-empty">Áudio será renderizado ao ouvir</div>}
      <div className="transport">
        <Button type="button" onClick={() => void player.toggleBox(box.id, box.head_number)} loading={active && player.loading} aria-pressed={active && player.playing}>{active && player.playing ? "Parar" : "Ouvir"}</Button>
        <label className="check"><input type="checkbox" checked={player.loop} onChange={(e) => player.setLoop(e.target.checked)} /> Repetir</label>
        <span className="time" aria-live="off">{active ? `${clock(player.time)} / ${clock(player.duration || box.audio?.duration_s || 0)}` : clock(box.audio?.duration_s ?? (box.length_bars * 4 * 60) / box.bpm)}</span>
      </div>
      <div className="box-actions">
        <Button type="button" variant={selected ? "primary" : "ghost"} onClick={onSelect}>{selected ? "Editando" : "Editar"}</Button>
        {onRegenerate && box.slot ? <Button type="button" variant="ghost" onClick={onRegenerate} aria-label={`Gerar nova versão da Caixa ${box.slot}`}>Nova versão</Button> : null}
        <Button type="button" variant="ghost" onClick={onDuplicate}>Duplicar</Button>
        <Button type="button" variant="ghost" onClick={onDelete} aria-label={`Excluir ${title}`}>Excluir</Button>
      </div>
    </article>
  );
}
