export type Book = {
  id: string;
  title: string;
  author: string;
  price: number;
  free: boolean;
  shelf: string;
  synopsis: string;
  pages: number;
  language: string;
};

export const books: Book[] = [
  { id: 'dom-casmurro', title: 'Dom Casmurro', author: 'Machado de Assis', price: 0, free: true, shelf: 'Clássicos grátis', synopsis: 'Clássico brasileiro de domínio público, para ler inteiro dentro da AURA.', pages: 256, language: 'Português' },
  { id: 'a-revolucao-dos-bichos', title: 'A revolução dos bichos', author: 'George Orwell', price: 19.9, free: false, shelf: 'Mais lidos', synopsis: 'Fábula política curta e poderosa, perfeita para ler e debater em dupla.', pages: 152, language: 'Português' },
  { id: 'meu-numero-certo', title: 'Meu número certo', author: 'Lana Tyler', price: 3.99, free: false, shelf: 'Romance', synopsis: 'Romance com jogador de hóquei, convivência forçada e melhor amigo do irmão.', pages: 788, language: 'Português' },
  { id: 'a-hipotese-do-amor', title: 'A hipótese do amor', author: 'Ali Hazelwood', price: 29.9, free: false, shelf: 'Romance', synopsis: 'Romance leve e impossível de largar no meio.', pages: 336, language: 'Português' },
];
