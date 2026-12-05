# Controle de Gastos

App web (PWA) de controle de gastos pessoais, em português, feito para o iPhone
(Safari → "Adicionar à Tela de Início").

- Vite + JavaScript puro, Chart.js e SheetJS (leitura do extrato .xlsx).
- Todos os dados ficam no aparelho, em IndexedDB. Sem analytics, sem CDN em tempo de execução, sem chamadas de rede.
- Hospedagem estática no GitHub Pages.

## Privacidade

O extrato real do banco (`financas.xlsx`) **nunca** vai para o git. O `.gitignore`
bloqueia `*.xlsx`, `*.xls`, `*.csv` e `backup-*.json`. A única planilha versionada é
`tests/fixtures/exemplo.xlsx`, com nomes e valores inventados.

Antes de cada commit, confira com `git status` que nenhuma planilha real aparece.

## Desenvolvimento

```bash
npm install
npm run dev     # servidor local
npm test        # testes do leitor de extrato
npm run build   # gera a pasta dist/
```

Instruções de publicação no GitHub Pages e de instalação no iPhone entram aqui
quando o app estiver pronto.
