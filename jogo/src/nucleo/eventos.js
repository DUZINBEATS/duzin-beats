// Barramento de eventos: os sistemas conversam por aqui sem se importarem uns aos outros.
// Um evento conta o que aconteceu; quem emite não sabe quem ouve.
//   rua        batida {forca, veiculo, x, z, mole}   bateram {quem, forca}   tombo {veiculo, v, naAgua}   solavanco {forca, veiculo}
//              atropelou {pessoa, v}   infracao {tipo, x, z}   multa   guincho {veiculo}   buzina   buzinaram {quem}
//   manobra    grau {segundos, angulo, veiculo}   fimgrau e fimrl {segundos, caiu, veiculo}
//   veículo    montou, embarcou, desmontou, caiunagua {veiculo}   porta {veiculo, bateu}   comprou {id, preco, carne}   vendeu {id, valor}
//   corpo      pulo, pouso, queda, mergulho {v}   rolou   escalou {h}   esbarrao {v}   dormiu {horas}
//   vida       hora {hora, dia, pulo}   dia {dia}   dinheiro {valor, motivo, origem}   visual
//              laco {quem, valor}   rumo {valor}   cabeca {valor, motivo}   crime {tipo, x, z, peso}
//   gente      falou {quem, texto}   grito {quem, texto}   recado {de, texto, calado}   carinho {cao}   chute   gol {time}
//   história   missao {tipo: 'inicio'|'fim'|'falha', id, vida, repete}   escolha {marca, opcao}
//   aparelho   foto {x, z, yaw}   postou {lugar, ganhou, seguidores}   naoguardou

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
