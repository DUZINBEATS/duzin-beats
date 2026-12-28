// Os tamanhos de missão, do jeito que aparecem no mapa, no celular e em cima da cabeça de quem chama.

export const TIPOS = {
  principal: {
    nome: 'História principal',
    curto: 'História',
    cor: '#e9a91c',
    icone: 'estrela',
    peso: 5,
    svg: '<path d="m12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z"/>',
  },
  secundaria: {
    nome: 'História de alguém',
    curto: 'Gente',
    cor: '#9a63d6',
    icone: 'conversa',
    peso: 4,
    svg: '<path d="M4 5.5A2 2 0 0 1 6 3.5h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6.5L7 20v-4.5H6a2 2 0 0 1-2-2z"/>',
  },
  rapida: {
    nome: 'Rapidinha',
    curto: 'Rapidinhas',
    cor: '#3f9d5a',
    icone: 'raio',
    peso: 2,
    svg: '<path d="M13.5 2.5 5 13.5h5.5l-1.3 8L18 10h-5.7z"/>',
  },
  trabalho: {
    nome: 'Trabalho',
    curto: 'Trabalho',
    cor: '#2f7fc4',
    icone: 'maleta',
    peso: 3,
    svg: '<path d="M9 4.5h6V7h5v12.5H4V7h5zM10.8 6.3V7h2.4v-.7z"/>',
  },
  errada: {
    nome: 'Vida errada',
    curto: 'Vida errada',
    cor: '#c23a32',
    icone: 'caveira',
    peso: 3,
    svg: '<path d="M12 3c-4.5 0-8 3-8 7.5 0 2.7 1.3 4.3 3 5.5V20h10v-4c1.7-1.2 3-2.8 3-5.5C20 6 16.5 3 12 3z"/>',
  },
  evento: {
    nome: 'Evento',
    curto: 'Eventos',
    cor: '#e0488f',
    icone: 'nota',
    peso: 3,
    svg: '<path d="M9 4l10-1.5v12a3 3 0 1 1-2-2.8V6.4L11 7.3v8.9a3 3 0 1 1-2-2.8z"/>',
  },
};
export const tipoDe = (m) => m.tipo ?? (m.vida === 'errada' ? 'errada' : m.repete ? 'trabalho' : 'principal');
