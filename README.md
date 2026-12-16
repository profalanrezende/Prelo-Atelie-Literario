<div align="center">

<img src="icons/icon-512.png" alt="Prelo" width="132">

# Prelo

**Ateliê de livros — do primeiro rascunho ao prelo.**

Escreva sem distração. Diagrame como uma editora. Exporte em PDF/A e DOCX.

![PDF/A-1b](https://img.shields.io/badge/PDF%2FA-1b%20validado-2c4aae?style=flat-square)
![Offline](https://img.shields.io/badge/funciona-offline-1d7a4b?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-c4412c?style=flat-square)
![Sem servidor](https://img.shields.io/badge/sem-servidor%20%C2%B7%20sem%20conta-555?style=flat-square)

<img src="docs/screenshots/editor.webp" alt="Tela de escrita do Prelo" width="880">

</div>

---

## O que é

O **Prelo** é um editor de livros que roda inteiro no navegador. Ele junta duas coisas que quase nunca andam juntas: a calma de um editor de texto sem distrações e o rigor de uma diagramação editorial. Você escreve em uma folha limpa, em tela cheia, e o Prelo cuida de margens espelhadas, hifenização, numeração, abertura de capítulos, sumário e dos arquivos prontos para a gráfica.

Foi pensado para quem vai do autor independente ao profissional: escolha o formato de impressão, comece a escrever e entregue um PDF/A ou um DOCX formatado.

> *No prelo* é a expressão que se usa para um livro que está sendo impresso. É para lá que o app leva o seu texto.

---

## Em destaque

| | |
|---|---|
| **Escrita sem ruído** | Abre em tela cheia, com modo foco, rolagem “máquina de escrever” e uma barra de ferramentas que sai do caminho. Aspas, travessão de diálogo (— ) e reticências tipográficas saem sozinhos. |
| **Diagramação de editora** | Motor próprio de tipografia: quebra de linhas Knuth–Plass, hifenização em português, controle de viúvas e órfãs, linha de base, versaletes na abertura, capitular e margens espelhadas. |
| **Pronto para a gráfica** | PDF/A-1b (ISO 19005-1) com fontes incorporadas, perfil sRGB e marcadores, validado com o veraPDF. |
| **Word, sem sofrimento** | DOCX com seções, cabeçalhos pares e ímpares, numeração oculta onde deve ser, sumário e fontes incorporadas. |
| **Metas sem pressão** | Metas por palavras, capítulos e livros, com registro por sessão e reprogramação gentil quando a meta não é batida. |
| **Capa do livro** | Arte de capa recortada na proporção exata do formato e inserida como primeira página do PDF. |
| **Tudo no seu aparelho** | Funciona offline, sem conta e sem enviar nada para servidor algum. |

<div align="center">
<img src="docs/screenshots/paginas.webp" alt="Visão de páginas em duplas" width="880">
<br><sub>Visão de páginas em duplas: o que você vê é a página que será impressa.</sub>
</div>

---

## Formatos de livro

Cinco tamanhos usuais de impressão sob demanda, mostrados em escala real na biblioteca. Cada formato já traz margens, corpo, entrelinha e recuo adequados.

| Formato | Medida (L × A) | Indicado para |
|---|---|---|
| **Bolso** | 11,5 × 18 cm | Livros curtos, até ~220 páginas; o mais econômico |
| **Brochura** | 13,8 × 21 cm | Ficção e leitura geral, a partir de ~120 páginas |
| **Padrão** | 15,5 × 23 cm | Formato corrente de mercado, até 1.000 páginas |
| **Quadrado** | 20 × 20 cm | Infantil, ilustrados e catálogos |
| **A4** | 21 × 29,7 cm | Didático, técnico, acadêmico e artes |

### Modelos de obra

Romance e ficção · Contos e crônicas · Poesia · Infantil e ilustrado · Não ficção e ensaio · Didático e técnico · **Trabalho acadêmico (ABNT)** · Em branco.

O modelo define a estrutura (falso rosto, folha de rosto, créditos, dedicatória, epígrafe, sumário, capítulos, agradecimentos, sobre o autor…), o estilo de abertura de capítulo e os padrões tipográficos.

---

## Escrita e edição

- **Estrutura do livro** em barra lateral: reordene por arrastar, adicione e remova partes (prefácio, capítulos, apêndices, referências…).
- **Formatação essencial**: estilos de parágrafo, fonte, tamanho, negrito, itálico, sublinhado, alinhamento, citação e **capitular**.
- **Quebra de página**, separadores de cena e **imagens**.
- **Localizar e substituir** em todo o livro.
- **Histórico de versões**: instantâneos automáticos e manuais, com restauração em um clique.
- **Variáveis** como `{{autor}}`, `{{titulo}}` e `{{ano}}`, resolvidas na hora de diagramar.
- **Perfil do autor** que preenche sozinho a falso rosto, a folha de rosto, os créditos, o direito autoral, o cabeçalho e “Sobre o autor”.

### Imagens e separadores

Cole uma imagem direto no texto com **Ctrl+V** (ou arraste um arquivo) para usá-la como separador de capítulo ou de parte, ilustração ou vinheta. O Prelo converte para JPEG RGB, exigência do PDF/A-1, e permite ajustar o tamanho com um clique.

### Fontes

Treze famílias serifadas e legíveis já vêm incluídas — EB Garamond, Crimson Pro, Crimson Text, Literata, Lora, Source Serif 4, Spectral, Libre Baskerville, Cormorant Garamond, Playfair Display, Tinos, Atkinson Hyperlegible e Nunito. Além delas, você pode **adicionar fontes baixadas** (`.ttf`, `.otf`, `.woff`, `.woff2`); elas ficam salvas no aparelho e são incorporadas no PDF e no DOCX.

---

## Padrões literários

- **Margens espelhadas** (interna junto à lombada) e tipografia serifada por padrão.
- **Número de página** no rodapé externo, centralizado ou no topo à direita (ABNT), contado desde a falso rosto ou reiniciado no primeiro capítulo.
- **Sem número** nas páginas pré-textuais (rosto, créditos, dedicatória, sumário) e nas aberturas de capítulo, que continuam sendo contadas.
- Abertura de capítulo clássica, moderna, minimalista ou acadêmica, no início de página ímpar ou em qualquer página.
- Sumário automático com pontilhado e marcadores no PDF.
- **Verificação de impressão**: páginas pares, faixa recomendada do formato, margem de lombada, resolução das imagens e da capa, partes vazias e dados faltando, além da lombada estimada.

---

## Metas de escrita

<div align="center">
<img src="docs/screenshots/recepcao-metas.webp" alt="Tela de recepção com cadastro de metas" width="780">
</div>

Na primeira abertura, uma tela de recepção — sobre o app desfocado — pede seu **nome real**, o **nome na obra** (nome ou pseudônimo) e suas **metas**:

- **Palavras** por sessão;
- **Capítulos** por sessão (um capítulo conta ao passar de 300 palavras);
- **Livros**, por sessão, semana, mês ou ano (conta quando você marca o livro como concluído).

Cada abertura do app é uma **sessão**, registrada com as palavras escritas, os capítulos feitos e o resultado. Se você não bater a meta, o Prelo **reprograma sem pressão**: a diferença é distribuída aos poucos nas próximas sessões, com limite de 50% a mais por vez, e o excesso de uma boa sessão abate a dívida anterior. O histórico e a sequência de sessões ficam no painel de metas.

A tela de recepção aparece uma única vez. Metas e nomes podem ser alterados quando quiser, em **Configurações** ou no **Perfil**.

---

## Capa

<div align="center">
<img src="docs/screenshots/capa.webp" alt="Editor de capa" width="780">
</div>

Escolha uma imagem de capa em **Livro › Capa**. O Prelo a recorta **exatamente na proporção do formato** do livro (arraste para reposicionar, use o zoom para enquadrar), informa o tamanho ideal em pixels e a resolução efetiva (dpi), e guarda a arte junto do livro. Ao exportar, a capa vira a **primeira página do PDF/A**, na medida do livro, e também entra no EPUB. Na biblioteca, cada livro aparece com a sua capa.

---

## Exportação

| Saída | Detalhes |
|---|---|
| **PDF/A-1b** | ISO 19005-1, fontes incorporadas e subconjuntadas, XMP, perfil de saída sRGB, marcadores, capa opcional. Validado com o veraPDF em todos os formatos e modelos. |
| **DOCX** | OOXML escrito à mão: seções por parte, margens espelhadas, cabeçalhos e rodapés pares/ímpares, numeração oculta nas aberturas, sumário, capitular nativa e fontes incorporadas. |
| **EPUB 3** | Livro digital reflowable, com capa e sumário de navegação. |
| **Markdown** | Só o texto, com marcações básicas. |
| **Backup (`.prelo`)** | Arquivo único com o livro completo, para guardar ou levar a outro aparelho. Também abre arquivos `.lauda` de versões anteriores. |

---

## Compatibilidade

O Prelo é um aplicativo web estático (HTML, CSS e JavaScript), sem etapa de compilação e sem servidor.

| Plataforma | Navegadores | Observações |
|---|---|---|
| **Computador** (Windows, macOS, Linux) | Chrome e Edge 111+, Firefox 113+, Safari 16.2+ | Atalhos de teclado completos; F11 alterna tela cheia. |
| **Tablet** (iPadOS, Android) | Safari, Chrome | Interface de toque, barra de formatação rolável. |
| **Celular** (iOS, Android) | Safari, Chrome | Estrutura do livro em gaveta lateral. No iPhone, a tela cheia vem ao instalar o app na Tela de Início. |

- **Offline**: depois da primeira abertura, tudo funciona sem internet (service worker com cache completo, fontes incluídas).
- **Instalável (PWA)**: manifesto com `display: fullscreen`; abre como aplicativo, em tela cheia.
- **Execução local**: também abre direto do arquivo `index.html`, sem servidor. Para esse modo, prefira navegadores baseados em Chromium.
- **Dados**: os livros ficam no armazenamento do próprio navegador (IndexedDB), no aparelho. Nada é enviado para fora. Faça backups com **Exportar › Backup do livro**.
- **Acessibilidade**: tema claro, escuro e sépia; navegação por teclado; respeito a `prefers-reduced-motion`; fonte de interface de alta legibilidade.

---

## Tecnologia

- JavaScript puro, sem frameworks e sem build; scripts clássicos (funciona em `file://`).
- Motor de diagramação, escritor de PDF/A, escritor de DOCX e de EPUB próprios.
- Bibliotecas embutidas: [fontkit](https://github.com/foliojs/fontkit) (leitura e subconjunto de fontes), [fflate](https://github.com/101arrowz/fflate) (compactação), [Hypher](https://github.com/bramstein/hypher) com padrões de hifenização em português.
- Armazenamento local com IndexedDB e `localStorage`.

### Estrutura

```
index.html            ponto de entrada
manifest.webmanifest  PWA
sw.js                 service worker (offline)
css/app.css           interface e temas
js/core/              formatos, modelo do livro, fontes, diagramação, metas, armazenamento
js/export/            PDF/A, DOCX, EPUB
js/ui/                biblioteca, editor, visão de páginas, painéis
js/vendor/            bibliotecas embutidas
fonts/                fontes incluídas (subconjunto latino)
icons/                identidade visual e ícones do app
docs/screenshots/     capturas de tela
```

---

## Limitações conhecidas

- Notas de rodapé ainda não são suportadas.
- Fontes OpenType com contornos PostScript (`.otf` CFF) funcionam na tela, mas não geram PDF/A; prefira `.ttf`.
- O Word pode paginar o DOCX de forma um pouco diferente do PDF; o PDF é a referência para a gráfica.
- A capa é a frente do livro, na medida do formato; a capa completa com lombada e orelhas não é gerada.

---

## Licenças de terceiros

As fontes incluídas são distribuídas sob a **SIL Open Font License 1.1** (Tinos sob Apache 2.0). Fontkit, fflate e Hypher são software livre (MIT/BSD). Cada fonte pertence aos seus respectivos autores.

---

## Sobre o desenvolvedor

<div align="center">

**A.R.S. HTML GAMES e APPS**

Aplicativos e jogos em HTML, criados por **Alan Rezende**.

✉️ [contato.alanrezende@gmail.com](mailto:contato.alanrezende@gmail.com)

<sub>© A.R.S. HTML GAMES e APPS. Todos os direitos reservados.</sub>

</div>
