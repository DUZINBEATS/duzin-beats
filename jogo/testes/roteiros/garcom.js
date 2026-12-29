// tela: {"w":844,"h":390,"toque":true}
// Quem segura a bandeja: seis pedidos andando no bar sem derrubar, a conversa com o Montanha e o bico que se repete.
robo.historia({ feitas: ['bolo-da-lurdes', 'gelo-do-divino', 'campea-de-2023'] });
const M = jogo.missoes;
/** Serve o turno inteiro: pega no balcão, anda desviando de mesa e gente, entrega. */
const turno = async (nome) => {
  let serviu = 0;
  let sobrou = 100;
  for (let k = 0; k < 16 && M.atual && !jogo.cartaoAberto; k++) {
    if (jogo.dialogo.aberto) {
      robo.conversa(2);
      robo.roda(0.3);
      continue;
    }
    const e = M.etapa;
    if (e?.tipo !== 'fazer') break;
    const p = typeof e.em === 'function' ? e.em(M) : e.em;
    if (robo.caminha(p.x, p.z, Math.min(1.8, p.r * 0.95), 30) < 0) return { serviu, sobrou, preso: `${p.x}, ${p.z}` };
    robo.roda(0.2);
    if (J.segura?.ocupa) {
      sobrou = Math.min(sobrou, M.dados?.carga ?? 100);
      if (nome && serviu === 1) {
        robo.pinta();
        await foto(nome);
      }
      serviu++;
    }
    robo.usa();
    robo.roda(0.3);
  }
  return { serviu, sobrou };
};
robo.aceita('montanha');
confere('o Montanha aceitou', M.atual?.m.id === 'quem-segura-a-bandeja', M.etapa?.tipo);
J.poe(688.5, -39, Math.PI);
jogo.camera.corta(Math.PI);
robo.roda(0.3);
const a = await turno('bandeja');
confere('serviu o turno', a.serviu >= 5 && !a.preso && !M.parada, JSON.stringify(a));
confere('não derrubou tudo', a.sobrou > 20, String(a.sobrou));
if (M.etapa?.tipo === 'falar') robo.aceita('montanha');
confere('fechou a história', !!estado.missoes['quem-segura-a-bandeja'], robo.cartaz);
robo.cartao();
robo.roda(1);
confere('agora entra sem pagar', jogo.represa.bar.daCasa === true || jogo.represa.bar.pago === true);

M.inicia(M.lista.find((m) => m.id === 'bico-de-garcom'));
robo.roda(0.2);
robo.conversa(0);
robo.roda(0.3);
confere('o bico começou', M.atual?.m.id === 'bico-de-garcom', M.etapa?.tipo);
J.poe(688.5, -39, Math.PI);
robo.roda(0.3);
const antes = estado.dinheiro;
const b = await turno();
if (M.etapa?.tipo === 'falar') robo.aceita('montanha');
confere('o bico pagou', estado.dinheiro > antes, `${JSON.stringify(b)} · ${robo.cartaz}`);
