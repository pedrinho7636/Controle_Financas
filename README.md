# Controle de Gastos

App web (PWA) de controle de gastos pessoais, em português, feito para o iPhone.
Todos os dados ficam **só no aparelho** (IndexedDB): sem servidor, sem analytics,
sem CDN e sem nenhuma chamada de rede. As bibliotecas entram no build.

- Vite + JavaScript puro, Chart.js.
- O `.xlsx` do banco é lido por um leitor próprio (`src/xlsx-lite.js`), sem dependências.

## Privacidade

O extrato real do banco (`financas.xlsx`) **nunca** vai para o git. O `.gitignore`
bloqueia `*.xlsx`, `*.xls`, `*.csv` e `backup-*.json`. A única planilha versionada é
`tests/fixtures/exemplo.xlsx`, com nomes e valores inventados
(gerada por `python3 scripts/gerar-exemplo.py`).

O código só tem regras de categoria **genéricas**. Regras com nomes de pessoas ou de
lojas ficam no aparelho: crie em Ajustes ou importe um backup que já as tenha.

Antes de cada commit, confira com `git status` que nenhuma planilha real aparece.

## Desenvolvimento

```bash
npm install
npm run dev            # servidor local
npm test               # testes do leitor com o extrato falso
npm run build          # gera a pasta dist/
npm run build:mockup   # um único HTML com dados fictícios, em mockup/
```

### Conferir com o extrato real (só na sua máquina)

```bash
npm run verificar -- /caminho/para/financas.xlsx
```

Mostra quantos lançamentos foram lidos e o primeiro e o último, para comparar com a
planilha. Nada é gravado nem enviado. O resultado esperado não fica escrito no
repositório.

## Publicar no GitHub Pages

1. No GitHub, abra **Settings → Pages** e em **Source** escolha **GitHub Actions**.
2. Cada push na `main` roda `.github/workflows/pages.yml`: testes, build e publicação.
3. O endereço fica `https://<seu-usuario>.github.io/Controle_Financas/`.

Se o repositório mudar de nome, ajuste `base` em `vite.config.js`.

## Instalar no iPhone

1. Abra o endereço acima no **Safari**.
2. Toque em **Compartilhar** → **Adicionar à Tela de Início**.
3. Abra pelo ícone. Depois da primeira abertura o app funciona sem internet.

## Usar

- **Importar:** salve o `.xlsx` que o banco manda (ex.: anexo do e-mail → "Salvar em
  Arquivos") e toque em **Importar extrato**. O app mostra quantos lançamentos são novos
  e quantos já existiam antes de salvar. Reimportar o mesmo arquivo não duplica nada.
- **Backup:** em Ajustes → Fazer backup, escolha "Salvar em Arquivos" → iCloud Drive.
  O Safari pode apagar dados de sites pouco usados; o app lembra do backup depois de
  cada importação e quando o último tiver mais de 30 dias.
- **Exportar:** gera uma página HTML com os números de um período, congelados, para
  compartilhar com outra pessoa. Ela abre no navegador, sem precisar do app.
- **Mês de salário:** em Ajustes, troque o período de "mês do calendário" para
  "de um pagamento de salário até o próximo".
- **Personalizar:** em Ajustes → Personalizar dá para escolher tema (automático, claro
  ou escuro), cor de destaque, tamanho da letra, a aba que abre primeiro, quais abas
  aparecem na barra, a categoria que conta como salário, com quantos meses a média é
  comparada e em que porcentagem o limite começa a avisar. Em Ajustes → Categorias dá
  para mudar nome, ícone (emoji) e tipo, e para apagar categorias. Tudo isso entra no
  backup.
- **Metas:** além da meta de investimento e do limite por categoria, dá para pôr um limite
  de gastos do mês somando tudo e criar metas próprias juntando categorias, como "no
  máximo R$ 700 em Comer fora e Beleza" ou "pelo menos R$ 300 em Poupança". Elas
  aparecem na aba Mês.
- **Regras:** toque numa regra para escolher onde ela procura (descrição, tipo ou os
  dois), se o texto tem que ser exato, se vale só para entradas ou saídas e uma faixa
  de valor. O app mostra com quantos lançamentos ela bate. As setas mudam a ordem, e a
  primeira regra que bater vence.
