# GFin (versão por link)

Controle financeiro pessoal que roda no Safari do iPhone e pode ser adicionado à Tela de Início como um app.
Todos os dados ficam **só no seu iPhone** (banco de dados do próprio navegador). Este repositório guarda apenas o código.

**Link:** https://gustavosouzalima591-droid.github.io/gfin-web/

## Instalar no iPhone
1. Abra o link no **Safari**.
2. Toque em **Compartilhar** ▸ **Adicionar à Tela de Início** ▸ **Adicionar**.
3. Abra pelo ícone GFin. Na primeira vez, vá em Configurações ▸ Segurança para ligar o Face ID ou a senha.

Importante: os dados do app da Tela de Início são separados dos dados do Safari. Use sempre pelo ícone e faça backup em Configurações ▸ Backup.

## O que tem
- Início com saldo, dívidas restantes, gastos do mês, compromissos, próximos pagamentos, gráficos e previsão de 12 meses.
- Movimentações com busca, filtros e revisão de pendências.
- Cartões com faturas atuais e futuras, parcelamento automático e pagamento de fatura (sem contar em dobro).
- Dívidas com parcelas pagas/pendentes, pagamentos parciais e % quitado.
- Leitor de comprovantes (Pix, cartão, cupom, nota, boleto, recibo, prints) que funciona offline, em português, com revisão antes de salvar e foto original guardada.
- Colar texto de SMS/notificação e importar compras gravadas pelos Atalhos (arquivo `GFin/fila.txt` no iCloud Drive). O passo a passo está em Configurações ▸ Automações.
- Backup/restauração, exportar CSV e relatório para PDF.
- Bloqueio por Face ID ou senha. Não guarda senhas bancárias, CVV nem número completo de cartão.

## Desenvolvimento
- HTML/CSS/JS puro (módulos ES), sem build. Teste local: `python3 -m http.server` e abrir `http://localhost:8000`.
- Testes da lógica: `TZ=America/Sao_Paulo node --test tests/core.test.mjs`.
- Cada push na `main` roda os testes e publica no GitHub Pages (`.github/workflows/pages.yml`).
- OCR: tesseract.js 7 + core 7 + `por` (best_int), servidos do próprio site (licença Apache 2.0).
