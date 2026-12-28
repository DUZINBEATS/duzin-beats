// Barramento de eventos: os sistemas conversam por aqui sem se importarem uns aos outros.
// Eventos em uso:
//   dinheiro {valor, motivo, origem}   infracao {tipo, x, z}     solavanco {forca}
//   batida {forca}   tombo {}          atropelou {pessoa}        grau {segundos, caiu}
//   montou {veiculo} desmontou {veiculo}   missao {tipo: 'inicio'|'fim'|'falha', id}
//   hora {hora, dia, pulo}   dia {dia}   laco {quem, valor}   rumo {valor}   crime {tipo, x, z, peso}
//   recado {de, texto}   preso {}   assalto {loja}   visual {}   escolha {marca, opcao}

const ouvintes = new Map();
export const eventos = {
  em(nome, fn) {
    if (!ouvintes.has(nome)) ouvintes.set(nome, new Set());
    ouvintes.get(nome).add(fn);
    return () => ouvintes.get(nome).delete(fn);
  },
  emite(nome, dados = {}) {
    ouvintes.get(nome)?.forEach((fn) => fn(dados));
  },
};
