# AURA — Livros

Aplicativo brasileiro de leitura, comunidade e venda direta de livros, feito em
**React Native com Expo e TypeScript**, pensado para Android/Google Play e iOS.

## O que tem aqui

- Início, Biblioteca, Loja, Comunidade e Mais
- Catálogo de livros pagos e gratuitos, com página de detalhe do livro
- Chat flutuante da Aura, que recomenda livros por conversa
- Tela de conta própria de leitor/autor, com campo de código 2FA
- Camada de serviços em `src/services/api.ts` para ligar no backend próprio

## Como rodar

```bash
npm install
npm start
```

Depois abra no Expo Go ou em um emulador Android.

## Próximos passos para produção

1. Ligar `API_URL` no backend próprio da AURA (contas, 2FA, banco de dados,
   autores, pedidos, comunidade e salas de leitura em dupla).
2. Configurar o meio de pagamento interno para venda de livros pagos.
3. Gerar o build Android com EAS e publicar na Google Play com a conta de
   desenvolvedor do dono.

Livros de terceiros protegidos por direitos autorais só entram com direito de
venda; gratuitos públicos são de domínio público ou publicados pelo próprio autor.
