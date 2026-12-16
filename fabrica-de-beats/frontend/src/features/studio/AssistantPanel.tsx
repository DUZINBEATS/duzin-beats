import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "../../app/router";
import { Alert, Button, Spinner } from "../../components/ui/ui";
import { assistantApi } from "../../services/api";
import type { AssistantAction, AssistantMessage, AssistantStatus, BoxView, Conversation } from "../../types/api";
import { errorMessage } from "../../utils/errors";

interface SpeechRecognitionLike {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void;
}
type RecognitionCtor = new () => SpeechRecognitionLike;
const recognitionCtor = (): RecognitionCtor | null => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
const STATUS_LABEL: Record<AssistantAction["status"], string> = { pending: "Aguardando sua decisão", approved: "Aplicada", rejected: "Recusada", failed: "Não foi possível aplicar", ignored: "Ignorada (a conversa seguiu)" };

function ActionCard({ a, busy, onApprove, onReject }: { a: AssistantAction; busy: boolean; onApprove: () => void; onReject: () => void }) {
  return (
    <li className={`proposal proposal-${a.status}`} aria-label={`Proposta: ${a.summary}`}>
      <p className="proposal-text">{a.summary}</p>
      {a.destructive && a.status === "pending" ? <p className="hint warn">Esta mudança substitui conteúdo (a versão anterior fica no histórico e dá para desfazer).</p> : null}
      {a.status === "pending" ? (
        <div className="toolbar">
          <Button type="button" onClick={onApprove} disabled={busy} variant={a.destructive ? "danger" : "primary"}>{a.destructive ? "Aplicar mesmo assim" : "Aplicar"}</Button>
          <Button type="button" variant="ghost" onClick={onReject} disabled={busy}>Recusar</Button>
        </div>
      ) : <p className="hint">{STATUS_LABEL[a.status]}{a.status === "failed" && typeof a.result.message === "string" ? `: ${a.result.message}` : ""}</p>}
    </li>
  );
}

export function AssistantPanel({ projectId, selectedBoxId, onApplied }: { projectId: string; selectedBoxId: string | null; onApplied: (box: BoxView, message: string) => void }) {
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [conv, setConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const Recognition = recognitionCtor();
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  const refreshStatus = useCallback(() => { assistantApi.status().then(setStatus).catch((e) => setError(errorMessage(e))); }, []);
  const loadConversation = useCallback(async (id: string) => { const r = await assistantApi.get(id); setConv(r.conversation); setMessages(r.messages); }, []);

  useEffect(() => {
    refreshStatus();
    assistantApi.list(projectId).then(async (r) => { const latest = r.conversations[0]; if (latest) await loadConversation(latest.id); }).catch((e) => setError(errorMessage(e)));
  }, [projectId, refreshStatus, loadConversation]);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [messages, busy]);
  useEffect(() => () => { recRef.current?.stop(); if (canSpeak) window.speechSynthesis.cancel(); }, [canSpeak]);

  const send = useCallback(async (raw: string, voice: boolean) => {
    const content = raw.trim();
    if (!content || busy) return;
    setError(null); setBusy(true);
    try {
      let current = conv;
      if (!current) { current = (await assistantApi.create(projectId)).conversation; setConv(current); }
      const now = new Date().toISOString();
      setMessages((m) => [...m, { id: -Date.now(), role: "user", text: content, voice, created_at: now, actions: [] }]);
      setText("");
      const r = await assistantApi.send(current.id, content, voice, selectedBoxId);
      await loadConversation(current.id);
      refreshStatus();
      if (speak && canSpeak) { window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(r.message.text); u.lang = "pt-BR"; window.speechSynthesis.speak(u); }
    } catch (e) { setError(errorMessage(e)); if (conv) await loadConversation(conv.id).catch(() => undefined); } finally { setBusy(false); }
  }, [busy, conv, projectId, selectedBoxId, loadConversation, refreshStatus, speak, canSpeak]);

  async function decide(a: AssistantAction, approve: boolean) {
    setError(null); setBusy(true);
    try {
      if (approve) { const r = await assistantApi.approve(a.id); onApplied(r.beat_box, "Alteração do assistente aplicada — dá para desfazer no Histórico"); } else { await assistantApi.reject(a.id); }
      if (conv) await loadConversation(conv.id);
    } catch (e) { setError(errorMessage(e)); if (conv) await loadConversation(conv.id).catch(() => undefined); } finally { setBusy(false); }
  }

  function toggleMic() {
    if (!Recognition) return;
    if (listening) { recRef.current?.stop(); return; }
    const rec = new Recognition();
    rec.lang = "pt-BR"; rec.interimResults = false; rec.continuous = false;
    rec.onresult = (e) => { const said = Array.from(e.results).map((r) => r[0]?.transcript ?? "").join(" ").trim(); if (said) void send(said, true); };
    rec.onerror = (e) => { setListening(false); setError(e.error === "not-allowed" ? "Permita o microfone no navegador para falar com o assistente." : "Não consegui ouvir. Tente de novo ou digite."); };
    rec.onend = () => setListening(false);
    recRef.current = rec; setListening(true); rec.start();
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text, false); } };
  const submit = (e: FormEvent) => { e.preventDefault(); void send(text, false); };

  if (!status) return <div className="panel">{error ? <Alert kind="error">{error}</Alert> : <Spinner label="Abrindo o assistente" />}</div>;
  const usage = status.usage;
  const blocked = !status.configured || !status.text_allowed;
  return (
    <section className="panel assistant" aria-label="Assistente de produção">
      <h2>Parceiro de Estúdio</h2>
      <p className="hint">Conversa de produção sobre funk, trap, drill, pagode e sertanejo. Ele <strong>propõe</strong> mudanças; nada é aplicado sem você tocar em <em>Aplicar</em>.</p>
      {!status.configured ? <Alert kind="info">O assistente ainda não está configurado neste servidor (falta o provedor de IA: <code>AI_PROVIDER</code> e <code>AI_API_KEY</code>). Veja docs/AI_ASSISTANT.md.</Alert> : null}
      {status.configured && !status.text_allowed ? <Alert kind="info">O assistente está nos planos Pro (texto) e Studio (texto e voz). <Link to="/plans">Ver planos</Link></Alert> : null}
      {error ? <Alert kind="error">{error}</Alert> : null}
      {usage ? <p className="hint" role="status">{usage.unlimited ? "Modo proprietário: comandos ilimitados." : `Comandos neste ciclo: ${usage.used} de ${usage.limit}.`}</p> : null}
      <div className="chat" role="log" aria-live="polite" aria-label="Conversa" ref={logRef}>
        {messages.length === 0 ? <p className="empty">Peça, por exemplo: “deixa o 808 mais pesado”, “faz uma virada no último compasso” ou “me dá uma ideia de melodia mais comercial”.</p> : null}
        {messages.map((m) => (
          <article key={m.id} className={`bubble bubble-${m.role}`}>
            <p>{m.text}{m.voice ? <span className="muted"> (voz)</span> : null}</p>
            {m.actions.length ? (
              <>
                <ul className="proposals">{m.actions.map((a) => <ActionCard key={a.id} a={a} busy={busy} onApprove={() => void decide(a, true)} onReject={() => void decide(a, false)} />)}</ul>
              </>
            ) : null}
          </article>
        ))}
        {busy ? <p className="hint" role="status"><span className="spinner" aria-hidden="true" /> O parceiro está pensando…</p> : null}
      </div>
      <form className="chat-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="assistant-text">Mensagem para o assistente</label>
        <textarea id="assistant-text" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} maxLength={status.max_chars} rows={3} placeholder="Escreva o que você quer fazer neste beat…" disabled={blocked || busy} />
        <div className="toolbar">
          <Button type="submit" disabled={blocked || busy || !text.trim()}>Enviar</Button>
          {status.voice_allowed && Recognition ? <Button type="button" variant="ghost" aria-pressed={listening} onClick={toggleMic} disabled={blocked || busy}>{listening ? "Ouvindo… toque para parar" : "Falar"}</Button> : null}
          {status.voice_allowed && canSpeak ? <label className="check"><input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} /> Ler as respostas em voz alta</label> : null}
          {conv ? <Button type="button" variant="ghost" onClick={() => { void assistantApi.remove(conv.id).then(() => { setConv(null); setMessages([]); }); }} disabled={busy}>Apagar conversa</Button> : null}
        </div>
        {status.voice_allowed && !Recognition ? <p className="hint">Seu navegador não oferece reconhecimento de voz; digite normalmente. A voz usa o reconhecimento do próprio navegador (Chrome/Edge/Safari).</p> : null}
        {!status.voice_allowed && status.text_allowed ? <p className="hint">Voz: disponível no plano Studio.</p> : null}
      </form>
    </section>
  );
}
