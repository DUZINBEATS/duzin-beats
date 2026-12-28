// Textura grande não precisa de duas casas: assim que sobe para a placa, a cópia do processador vai embora.
// Se o aparelho apagar a placa (celular que volta de outro aplicativo), `refaz` monta a folha outra vez.

const FOLHAS = [];

/** Entrega a textura aos cuidados daqui. refaz() devolve os mesmos bytes (na hora ou em promessa) ou, se ela é uma tela, só pinta de novo. */
export function folha(t, refaz) {
  t.onUpdate = () => {
    const i = t.image;
    if (i.getContext) i.width = i.height = 0;
    else i.data = null;
  };
  FOLHAS.push({ t, refaz });
  return t;
}
/** A placa esqueceu tudo: uma folha por vez, e cada uma sobe no próximo desenho. */
export async function refazFolhas() {
  for (const { t, refaz } of FOLHAS) {
    const d = await refaz();
    if (d) t.image.data = d;
    t.needsUpdate = true;
  }
}
/** Quanto de cópia ainda mora no processador, em bytes. Depois de abrir tem que ser zero (testes/roteiros/peso.js). */
export const pesoDasFolhas = () =>
  FOLHAS.reduce((s, { t: { image: i } }) => s + (i.getContext ? i.width * i.height * 4 : (i.data?.byteLength ?? 0)), 0);
