// Vida honesta, capítulo 1. A vida errada vai morar em errada.js com o mesmo formato
// e vida:'errada'. Uma fala é { quem, texto } ou { marca, opcoes:[{ valor, texto, resposta }] }.
import { estado, movimenta } from '../nucleo/estado.js';
import { LOCAIS, ENTREGAS } from '../mundo/mapa.js';
import { rota } from '../mundo/gps.js';
import { reais } from '../nucleo/util.js';

export const CONTA_DE_LUZ = 18700;
const NA_PADARIA = { x: 21, z: 26.4, yaw: Math.PI / 2 };
const MIRANTE = { x: 0, z: -174.5, r: 6 };

export const ABERTURA = [
  { quem: 'mae', texto: 'Nando, chegou a conta de luz. Cento e oitenta e sete reais, e vence essa semana.' },
  { quem: 'nando', texto: 'Deixa comigo, mãe. A Dona Cida tá precisando de entregador.' },
  { quem: 'mae', texto: 'Então vai. A padaria é logo ali na frente, depois da rua da feira. E juízo, hein?' },
];

const bolo = {
  id: 'bolo-da-lurdes', vida: 'honesta', quem: 'cida', titulo: 'O bolo da Dona Lurdes', refaz: NA_PADARIA,
  convite: 'Fale com a Dona Cida na padaria',
  etapas: [
    { tipo: 'falar', com: 'cida', objetivo: 'Fale com a Dona Cida', falas: [
      { quem: 'cida', texto: 'Você é o Nando da Neide? Chegou na hora certa, menino.' },
      { quem: 'cida', texto: 'Dona Lurdes faz oitenta anos hoje. A festa é no mirante, lá no topo do Morro do Sabiá, e o bolo ainda tá aqui.' },
      { quem: 'nando', texto: 'E a rua da feira, dá pra passar?' },
      { quem: 'cida', texto: 'De carro, não. De moto passa, devagar, no meio das barracas. Ou dá a volta, que é mais longe e cheia de lombada.' },
      { quem: 'cida', texto: 'E escuta: buraco, lombada correndo e grau acabam com o meu bolo. Pega a Baguete ali na porta. É velha, mas sobe.' },
    ] },
    { tipo: 'montar', veiculo: 'baguete', objetivo: 'Suba na Baguete, a moto da padaria' },
    { tipo: 'levar', volta: 1, objetivo: 'Leve o bolo até o mirante', destino: MIRANTE, tempo: 105, carga: { nome: 'Bolo' },
      falhaCarga: 'O bolo virou farofa. Dona Cida já está batendo outro.', falhaTempo: 'Cantaram parabéns com uma vela enfiada num pão de sal.',
      radio: [
        { em: 2, quem: 'cida', texto: 'Segue as setas no chão. Se for pela feira, vai na manha!' },
        { perto: { x: 0, z: -84, r: 9 }, quem: 'nando', texto: 'Vamo, Baguete... é só ladeira agora.' },
        { restante: 30, quem: 'cida', texto: 'Nando! Já tão acendendo a vela, menino!' },
      ] },
    { tipo: 'falar', com: 'lurdes', auto: true, objetivo: 'Entregue o bolo para a Dona Lurdes', falas: (d) => [
      ...(d.carga > 80 ? [{ quem: 'lurdes', texto: 'Olha só! Inteirinho, com cobertura e tudo. Nem parece que subiu esse morro.' }]
        : d.carga > 40 ? [{ quem: 'lurdes', texto: 'Deu uma amassadinha, né? Bolo torto também é bolo, meu filho.' }]
          : [{ quem: 'lurdes', texto: 'Isso aqui foi um bolo? Tá bom... a gente come de colher.' }]),
      { quem: 'lurdes', texto: 'Quando cheguei aqui, eu subia com lata d\'água na cabeça. Hoje o meu bolo sobe de moto.' },
      { quem: 'nando', texto: 'Parabéns, Dona Lurdes. A vista daqui é a melhor da vila.' },
      { quem: 'lurdes', texto: 'É de quem sobe. Toma, uma gorjeta. E não gasta com besteira!' },
    ] },
    { tipo: 'falar', com: 'zeca', objetivo: 'Zeca está te chamando na descida do mirante', falas: [
      { quem: 'zeca', texto: 'Nandinho! Suando a camisa por gorjeta de aniversário?' },
      { quem: 'nando', texto: 'É trabalho, Zeca.' },
      { quem: 'zeca', texto: 'Tenho um corre que paga vinte vezes isso. Uma caixa, uma moto e nenhuma pergunta.' },
      { marca: 'zeca', opcoes: [
        { valor: 'recusou', texto: 'Tô fora, Zeca.', resposta: [{ quem: 'zeca', texto: 'Orgulho não paga conta de luz. Mas beleza, respeito.' }] },
        { valor: 'talvez', texto: 'Depois a gente conversa.', resposta: [{ quem: 'zeca', texto: 'Aí sim. Meu número é o mesmo. Só não demora.' }] },
      ] },
    ] },
    { tipo: 'falar', com: 'cida', objetivo: 'Volte à padaria para receber', falas: (d) => [
      { quem: 'cida', texto: d.carga > 80 ? 'A Lurdes já me ligou chorando. O bolo chegou perfeito!' : 'A Lurdes me ligou. Disse que o bolo chegou... diferente. Mas chegou.' },
      { quem: 'cida', texto: 'Toma o combinado. E fica com a Baguete: tem entrega todo dia, é só falar comigo.' },
      { quem: 'cida', texto: 'Eu comecei com uma cesta na cabeça, sabia? Um dia você ainda tem a sua porta aberta nessa vila.' },
    ] },
  ],
  recompensa: (d) => [['Corrida', 4000], ['Bônus por rapidez', Math.round((Math.max(0, d.resta) / d.total) * 40) * 50], ['Gorjeta pelo bolo', Math.round((d.carga / 100) * 30) * 50]],
  depois: (jogo) => jogo.hud.aviso(`Faltam ${reais(Math.max(0, CONTA_DE_LUZ - estado.dinheiro))} para a conta de luz. Dona Cida tem mais entregas.`, 6),
};

const conta = {
  id: 'conta-de-luz', vida: 'honesta', quem: 'mae', titulo: 'A conta de luz',
  requer: (s) => s.missoes['bolo-da-lurdes'] && s.dinheiro >= CONTA_DE_LUZ,
  convite: 'Você juntou o dinheiro! Leve a conta de luz para a sua mãe',
  etapas: [{ tipo: 'falar', com: 'mae', objetivo: 'Fale com a sua mãe', falas: [
    { quem: 'nando', texto: 'Mãe, tá aqui. Cento e oitenta e sete, contadinho.' },
    { quem: 'mae', texto: 'Meu filho... tudo isso de entrega?' },
    { quem: 'nando', texto: 'Tudo de entrega. Ladeira por ladeira.' },
    { quem: 'mae', texto: 'Seu pai dizia que dinheiro limpo demora mais, mas dorme com a gente. Vem, tem café.' },
  ] }],
  aoConcluir: () => movimenta(-CONTA_DE_LUZ, 'Conta de luz', 'casa'),
  fim: { titulo: 'Fim do capítulo 1', texto: 'Conta paga, luz acesa. O bairro continua aberto: faça entregas, treine o grau e guarde dinheiro para o próximo capítulo.', botao: 'Continuar jogando' },
};

let ultimo = null;
const bico = {
  id: 'bico-da-padaria', vida: 'honesta', quem: 'cida', titulo: 'Entrega da padaria', repete: true, refaz: NA_PADARIA,
  requer: (s) => s.missoes['bolo-da-lurdes'],
  convite: 'Pegue uma entrega com a Dona Cida',
  etapas(jogo) {
    const op = ENTREGAS.filter((e) => e !== ultimo), d = (ultimo = op[Math.floor(Math.random() * op.length)]);
    const { metros } = rota(LOCAIS.padaria.x, LOCAIS.padaria.z, d.x, d.z);
    jogo.cliente(d);
    this.metros = metros;
    return [
      { tipo: 'falar', com: 'cida', objetivo: 'Pegue o pedido', falas: [{ quem: 'cida', texto: `Pedido de ${d.nome}, ${d.lugar}. Quentinho, então não demora!` }] },
      { tipo: 'montar', veiculo: 'baguete', objetivo: 'Suba na Baguete' },
      { tipo: 'levar', volta: 1, objetivo: `Entregue para ${d.nome}, ${d.lugar}`, destino: { x: d.x, z: d.z, r: 5.5 }, tempo: Math.round(metros / 7 + 16), carga: { nome: 'Pedido' }, falhaCarga: 'O pedido chegou em pedaços.', falhaTempo: `${d.nome} cansou de esperar e fez um miojo.` },
      { tipo: 'falar', com: 'cliente', auto: true, objetivo: 'Entregue o pedido', falas: (x) => [{ quem: 'cliente', texto: x.carga > 75 ? 'Opa, chegou quentinho! Valeu, Nando.' : 'Chegou meio sacudido, hein? Mas tá valendo.' }] },
    ];
  },
  recompensa(d) { return [['Entrega', 1800 + Math.round(this.metros / 50) * 200], ['Bônus por rapidez', Math.round((Math.max(0, d.resta) / d.total) * 20) * 50], ['Gorjeta', Math.round((d.carga / 100) * 12) * 50]]; },
  fim: { titulo: 'Entrega feita' },
};

export const HONESTA = [bolo, conta, bico];
