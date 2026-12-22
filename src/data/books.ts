export type Book = {
  id: string; title: string; author: string; price: number; free: boolean;
  shelf: string; synopsis: string; pages: number; language: string; color: string; rating: string;
};

export const books: Book[] = [
  { id:'dom-casmurro', title:'Dom Casmurro', author:'Machado de Assis', price:0, free:true, shelf:'Clássicos grátis', synopsis:'Clássico brasileiro de domínio público, para ler inteiro dentro da AURA.', pages:256, language:'Português', color:'#173F35', rating:'4,8' },
  { id:'memorias-postumas', title:'Memórias Póstumas de Brás Cubas', author:'Machado de Assis', price:0, free:true, shelf:'Clássicos grátis', synopsis:'O defunto autor conta a própria vida com ironia afiada.', pages:368, language:'Português', color:'#3B2F4A', rating:'4,9' },
  { id:'o-cortico', title:'O Cortiço', author:'Aluísio Azevedo', price:0, free:true, shelf:'Clássicos grátis', synopsis:'A vida fervendo num cortiço do Rio do século XIX.', pages:304, language:'Português', color:'#6B3410', rating:'4,6' },
  { id:'iracema', title:'Iracema', author:'José de Alencar', price:0, free:true, shelf:'Clássicos grátis', synopsis:'Romance de fundação do Brasil, curto e poético.', pages:160, language:'Português', color:'#14532D', rating:'4,5' },
  { id:'revolucao-bichos', title:'A revolução dos bichos', author:'George Orwell', price:19.9, free:false, shelf:'Mais lidos', synopsis:'Fábula política curta e poderosa, perfeita para ler e debater em dupla.', pages:152, language:'Português', color:'#7F1D1D', rating:'4,8' },
  { id:'meu-numero-certo', title:'Meu número certo', author:'Lana Tyler', price:3.99, free:false, shelf:'Romance', synopsis:'Romance com jogador de hóquei, convivência forçada e melhor amigo do irmão.', pages:788, language:'Português', color:'#1E3A8A', rating:'4,7' },
  { id:'hipotese-amor', title:'A hipótese do amor', author:'Ali Hazelwood', price:29.9, free:false, shelf:'Romance', synopsis:'Romance leve e impossível de largar no meio.', pages:336, language:'Português', color:'#831843', rating:'4,7' },
  { id:'e-assim-que-acaba', title:'É assim que acaba', author:'Colleen Hoover', price:34.9, free:false, shelf:'Romance', synopsis:'O romance que fez o Brasil inteiro chorar junto.', pages:368, language:'Português', color:'#9D174D', rating:'4,8' },
  { id:'paciente-silenciosa', title:'A paciente silenciosa', author:'Alex Michaelides', price:39.9, free:false, shelf:'Suspense', synopsis:'Ela atirou no marido e nunca mais falou. Por quê?', pages:336, language:'Português', color:'#111827', rating:'4,7' },
  { id:'garota-lago', title:'A garota do lago', author:'Charlie Donlea', price:29.9, free:false, shelf:'Suspense', synopsis:'Suspense de virar a noite sem perceber.', pages:296, language:'Português', color:'#164E63', rating:'4,6' },
  { id:'habitos-atomicos', title:'Hábitos Atômicos', author:'James Clear', price:49.9, free:false, shelf:'Autoajuda', synopsis:'Pequenas mudanças, resultados enormes.', pages:320, language:'Português', color:'#854D0E', rating:'4,9' },
  { id:'pai-rico', title:'Pai Rico, Pai Pobre', author:'Robert Kiyosaki', price:44.9, free:false, shelf:'Negócios', synopsis:'O livro que muda como você enxerga dinheiro.', pages:336, language:'Português', color:'#713F12', rating:'4,8' },
  { id:'harry-potter-1', title:'Harry Potter e a Pedra Filosofal', author:'J.K. Rowling', price:39.9, free:false, shelf:'Fantasia', synopsis:'Onde a magia começou para uma geração inteira.', pages:264, language:'Português', color:'#312E81', rating:'4,9' },
  { id:'senhor-aneis', title:'O Senhor dos Anéis', author:'J.R.R. Tolkien', price:79.9, free:false, shelf:'Fantasia', synopsis:'A maior aventura de fantasia já escrita.', pages:1216, language:'Português', color:'#365314', rating:'4,9' },
  { id:'duna', title:'Duna', author:'Frank Herbert', price:59.9, free:false, shelf:'Ficção científica', synopsis:'O deserto, a especiaria e o destino de um império.', pages:680, language:'Português', color:'#92400E', rating:'4,8' },
  { id:'pequeno-principe', title:'O Pequeno Príncipe', author:'Antoine de Saint-Exupéry', price:24.9, free:false, shelf:'Infantil', synopsis:'Para ler sozinho, em dupla e para os filhos.', pages:96, language:'Português', color:'#1D4ED8', rating:'4,9' },
];
