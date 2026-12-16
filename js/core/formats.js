/* Lauda — formatos, modelos e padrões editoriais */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';

  L.MM = 72 / 25.4; // pontos por milímetro

  /* ---------- Formatos de livro (largura x altura em mm) ---------- */
  L.FORMATS = [
    {
      id: 'bolso', name: 'Bolso', w: 115, h: 180, color: '#1f6b73', cloth: '#2b8791',
      short: '11,5 × 18 cm',
      use: 'Menor custo de impressão. Indicado para livros de até cerca de 200–220 páginas.',
      maxPages: 220, minPages: 40,
      margins: { top: 16, bottom: 18, inner: 19, outer: 12 },
      size: 10.5, lh: 1.38, indent: 4.5,
    },
    {
      id: 'f138', name: 'Brochura', w: 138, h: 210, color: '#7b2a3b', cloth: '#98384b',
      short: '13,8 × 21 cm',
      use: 'Bom para ficção e leitura geral, em obras com mais de 120 páginas.',
      maxPages: 600, minPages: 120,
      margins: { top: 18, bottom: 20, inner: 22, outer: 15 },
      size: 11, lh: 1.4, indent: 5,
    },
    {
      id: 'f155', name: 'Padrão', w: 155, h: 230, color: '#25397a', cloth: '#34499a',
      short: '15,5 × 23 cm',
      use: 'Formato padrão, muito usado. Aceita até 1.000 páginas e costuma sair mais barato que 16 × 23 cm.',
      maxPages: 1000, minPages: 60,
      margins: { top: 20, bottom: 22, inner: 24, outer: 17 },
      size: 11.5, lh: 1.4, indent: 5.5,
    },
    {
      id: 'quadrado', name: 'Quadrado', w: 200, h: 200, color: '#b4821b', cloth: '#cf9a2a',
      short: '20 × 20 cm',
      use: 'Indicado para livros ilustrados, infantis e catálogos.',
      maxPages: 200, minPages: 24,
      margins: { top: 18, bottom: 20, inner: 22, outer: 18 },
      size: 14, lh: 1.45, indent: 0,
    },
    {
      id: 'a4', name: 'A4', w: 210, h: 297, color: '#3a3f4a', cloth: '#50566a',
      short: '21 × 29,7 cm',
      use: 'Voltado a didáticos, universitários, técnicos, infantis, gráficos e arte. Custo de impressão maior.',
      maxPages: 600, minPages: 20,
      margins: { top: 25, bottom: 25, inner: 28, outer: 20 },
      size: 12, lh: 1.4, indent: 6,
    },
  ];
  L.formatById = function (id) { return L.FORMATS.find(function (f) { return f.id === id; }) || L.FORMATS[1]; };

  /* ---------- Tipos de parte do livro ---------- */
  // zone: front (pré-textual) | body (textual) | back (pós-textual)
  L.KINDS = {
    halftitle:       { name: 'Falso rosto', zone: 'front', auto: true, startOn: 'odd', toc: false },
    titlepage:       { name: 'Folha de rosto', zone: 'front', auto: true, startOn: 'odd', toc: false },
    copyright:       { name: 'Créditos e direitos', zone: 'front', startOn: 'even', toc: false, title: false, vAlign: 'bottom', small: true },
    dedication:      { name: 'Dedicatória', zone: 'front', startOn: 'odd', toc: false, title: false, vAlign: 'upper', italic: true, align: 'right' },
    epigraph:        { name: 'Epígrafe', zone: 'front', startOn: 'odd', toc: false, title: false, vAlign: 'middle', italic: true, align: 'right' },
    acknowledgments: { name: 'Agradecimentos', zone: 'front', startOn: 'odd', toc: true, title: true, plain: true },
    preface:         { name: 'Prefácio', zone: 'front', startOn: 'odd', toc: true, title: true, plain: true, number: true },
    foreword:        { name: 'Apresentação', zone: 'front', startOn: 'odd', toc: true, title: true, plain: true, number: true },
    abstract:        { name: 'Resumo', zone: 'front', startOn: 'odd', toc: false, title: true, plain: true, unnumbered: true },
    toc:             { name: 'Sumário', zone: 'front', auto: true, startOn: 'odd', toc: false },
    intro:           { name: 'Introdução', zone: 'body', startOn: 'any', toc: true, title: true, plain: true, number: true },
    chapter:         { name: 'Capítulo', zone: 'body', startOn: 'any', toc: true, title: true, number: true, counted: true },
    section:         { name: 'Parte livre', zone: 'body', startOn: 'any', toc: true, title: true, number: true },
    part:            { name: 'Folha de parte', zone: 'body', startOn: 'odd', toc: true, title: true, number: false, vAlign: 'middle', partTitle: true },
    afterword:       { name: 'Posfácio', zone: 'back', startOn: 'any', toc: true, title: true, plain: true, number: true },
    conclusion:      { name: 'Considerações finais', zone: 'body', startOn: 'any', toc: true, title: true, plain: true, number: true },
    ackback:         { name: 'Agradecimentos', zone: 'back', startOn: 'any', toc: true, title: true, plain: true, number: true },
    about:           { name: 'Sobre o autor', zone: 'back', startOn: 'any', toc: true, title: true, plain: true, number: true },
    references:      { name: 'Referências', zone: 'back', startOn: 'any', toc: true, title: true, plain: true, number: true, unnumbered: true },
    appendix:        { name: 'Apêndice', zone: 'back', startOn: 'any', toc: true, title: true, plain: true, number: true },
    colophon:        { name: 'Colofão', zone: 'back', startOn: 'any', toc: false, title: false, vAlign: 'bottom', small: true, number: false },
    blank:           { name: 'Página em branco', zone: 'body', startOn: 'any', toc: false, title: false, number: false },
  };

  /* ---------- Textos-padrão com variáveis ---------- */
  L.COPYRIGHT_TEXT =
    '<p class="ni">© {{ano}} {{titular}}</p>' +
    '<p class="ni">Todos os direitos reservados. Nenhuma parte desta obra pode ser reproduzida ou transmitida, por qualquer forma ou meio, sem autorização prévia do autor, exceto em citações breves com indicação da fonte.</p>' +
    '<p class="ni">Título: {{titulo}}</p>' +
    '<p class="ni">Autoria: {{autor}}</p>' +
    '<p class="ni">{{edicao}}</p>' +
    '<p class="ni">{{cidade}}, {{ano}}</p>' +
    '<p class="ni">ISBN: {{isbn}}</p>' +
    '<p class="ni">Revisão: {{revisao}}</p>' +
    '<p class="ni">Capa: {{capa}}</p>' +
    '<p class="ni">Ilustrações: {{ilustracao}}</p>' +
    '<p class="ni">Diagramação: {{diagramacao}}</p>' +
    '<p class="ni">Contato: {{email}}</p>' +
    '<p class="ni">{{site}}</p>';

  L.COLOPHON_TEXT =
    '<p class="c">Este livro foi composto em {{fonte}}, em formato {{formato}}.</p>' +
    '<p class="c">{{cidade}}, {{ano}}</p>';

  L.ABOUT_TEXT = '<p class="ni">{{bio}}</p>';

  /* ---------- Modelos (gêneros) ---------- */
  var FRONT_FICTION = ['halftitle', 'titlepage', 'copyright', 'dedication', 'epigraph', 'toc'];

  L.MODELS = [
    {
      id: 'romance', name: 'Romance e ficção', icon: 'romance',
      desc: 'Capítulos numerados, texto justificado com recuo, cabeçalho corrente e todas as páginas de abertura de um livro de ficção.',
      formats: ['f138', 'f155', 'bolso'],
      front: FRONT_FICTION, chapters: 3, chapterKind: 'chapter',
      back: ['ackback', 'about'],
      settings: { chapterLabel: 'cap', headStyle: 'classic', smallCapsOpening: true, dropCap: false },
    },
    {
      id: 'contos', name: 'Contos e crônicas', icon: 'contos',
      desc: 'Cada conto começa em página nova, só com título. Sumário com os títulos e abertura limpa.',
      formats: ['f138', 'bolso', 'f155'],
      front: FRONT_FICTION, chapters: 3, chapterKind: 'chapter', chapterTitle: 'Título do conto',
      back: ['ackback', 'about'],
      settings: { chapterLabel: 'none', headStyle: 'classic', smallCapsOpening: true, chapterSink: 5 },
    },
    {
      id: 'poesia', name: 'Poesia', icon: 'poesia',
      desc: 'Versos alinhados à esquerda, sem recuo nem hifenização; cada poema abre em página nova.',
      formats: ['bolso', 'f138', 'quadrado'],
      front: ['halftitle', 'titlepage', 'copyright', 'dedication', 'epigraph', 'toc'], chapters: 4, chapterKind: 'chapter', chapterTitle: 'Título do poema',
      back: ['ackback', 'about'],
      settings: { chapterLabel: 'none', headStyle: 'minimal', align: 'left', indent: 0, hyphenate: false, lh: 1.5, smallCapsOpening: false, runningHead: false, chapterSink: 4, tocLabel: 'Índice', paraSpacing: 0.5 },
    },
    {
      id: 'infantil', name: 'Infantil e ilustrado', icon: 'infantil',
      desc: 'Corpo de letra grande, texto sem recuo e páginas pensadas para imagens. Sem cabeçalho corrente.',
      formats: ['quadrado', 'a4', 'f155'],
      front: ['halftitle', 'titlepage', 'copyright', 'dedication'], chapters: 4, chapterKind: 'section', chapterTitle: 'Página',
      back: ['about'],
      settings: { chapterLabel: 'none', headStyle: 'minimal', fontFamily: 'Literata', size: 15, lh: 1.55, indent: 0, align: 'left', hyphenate: false, runningHead: false, smallCapsOpening: false, chapterStartOn: 'any', chapterSink: 0, paraSpacing: 0.6, pageNumber: 'center', showTitleOnSection: false },
    },
    {
      id: 'naoficcao', name: 'Não ficção e ensaio', icon: 'naoficcao',
      desc: 'Capítulos com subtítulos, citações em destaque e cabeçalho com o título do capítulo. Prefácio, referências e índice.',
      formats: ['f155', 'f138', 'a4'],
      front: ['halftitle', 'titlepage', 'copyright', 'dedication', 'epigraph', 'toc', 'foreword'], chapters: 3, chapterKind: 'chapter',
      back: ['conclusion', 'references', 'ackback', 'about'],
      settings: { chapterLabel: 'cap', headStyle: 'modern', smallCapsOpening: false, headerMode: 'chapter', tocDepth: 2 },
    },
    {
      id: 'didatico', name: 'Didático e técnico', icon: 'didatico',
      desc: 'Texto sem recuo, parágrafos espaçados, títulos de seção em destaque e sumário com dois níveis.',
      formats: ['a4', 'f155'],
      front: ['titlepage', 'copyright', 'toc', 'foreword'], chapters: 3, chapterKind: 'chapter',
      back: ['references', 'appendix', 'about'],
      settings: { chapterLabel: 'num', headStyle: 'modern', fontFamily: 'Source Serif 4', size: 11.5, lh: 1.45, indent: 0, paraSpacing: 0.6, align: 'left', hyphenate: true, smallCapsOpening: false, headerMode: 'chapter', tocDepth: 2, chapterSink: 3 },
    },
    {
      id: 'abnt', name: 'Trabalho acadêmico (ABNT)', icon: 'abnt',
      desc: 'A4, margens 3 / 2 / 3 / 2 cm, Times 12 com entrelinha 1,5, seções numeradas e página numerada no canto superior direito.',
      formats: ['a4'],
      front: ['titlepage', 'abstract', 'toc'], chapters: 3, chapterKind: 'section', chapterTitle: 'Seção primária',
      chapterNames: ['Introdução', 'Desenvolvimento', 'Considerações finais'],
      back: ['references'],
      lockFormat: 'a4',
      settings: {
        fontFamily: 'Tinos', size: 12, lh: 1.5, indent: 12.5, align: 'justify', hyphenate: true, mirror: false,
        margins: { top: 30, bottom: 20, inner: 30, outer: 20 },
        runningHead: false, pageNumber: 'top-right', chapterLabel: 'none', headStyle: 'abnt', chapterSink: 0, headingNumbering: true,
        smallCapsOpening: false, openingNumber: true, tocDepth: 3, numberFrontMatter: false, chapterStartOn: 'any',
      },
    },
    {
      id: 'branco', name: 'Em branco', icon: 'branco',
      desc: 'Só o texto: sem páginas pré-textuais. Adicione o que precisar depois.',
      formats: ['f138', 'f155', 'bolso', 'a4', 'quadrado'],
      front: [], chapters: 1, chapterKind: 'chapter', back: [],
      settings: { chapterLabel: 'none', headStyle: 'minimal', runningHead: false },
    },
  ];
  L.modelById = function (id) { return L.MODELS.find(function (m) { return m.id === id; }) || L.MODELS[0]; };

  /* ---------- Padrões tipográficos ---------- */
  L.DEFAULT_SETTINGS = {
    fontFamily: 'EB Garamond',
    headFamily: '',             // vazio = mesma do texto
    size: 11,                   // pt
    lh: 1.4,                    // entrelinha (múltiplo do corpo)
    align: 'justify',
    indent: 5,                  // mm
    paraSpacing: 0,             // linhas entre parágrafos
    hyphenate: true,
    mirror: true,               // margens espelhadas
    margins: { top: 18, bottom: 20, inner: 22, outer: 15 },
    chapterStartOn: 'any',      // any | odd
    chapterSink: 6,             // linhas de afundamento
    chapterLabel: 'cap',        // cap | num | roman | none
    headStyle: 'classic',       // classic | modern | minimal | abnt
    smallCapsOpening: true,
    dropCap: false,
    dropCapLines: 3,
    runningHead: true,
    headerMode: 'author-title', // author-title | chapter | none
    pageNumber: 'outer',        // outer | center | top-right | none
    numbering: 'continuous',    // continuous | restart
    scene: 'dots',              // dots | diamond | rule | stars | blank
    tocDepth: 1,
    tocLabel: 'Sumário',
    headingNumbering: false,
    numberFrontMatter: false,
    showTitleOnSection: true,
    widow: true,
  };

  /* ---------- Variáveis ---------- */
  L.VARS = [
    ['autor', 'Nome do autor / pseudônimo'], ['titular', 'Titular dos direitos'], ['titulo', 'Título do livro'],
    ['subtitulo', 'Subtítulo'], ['ano', 'Ano'], ['edicao', 'Edição'], ['editora', 'Editora / selo'],
    ['cidade', 'Cidade'], ['isbn', 'ISBN'], ['revisao', 'Revisão'], ['capa', 'Capa'], ['ilustracao', 'Ilustrações'],
    ['diagramacao', 'Diagramação'], ['email', 'E-mail'], ['site', 'Site / redes'], ['bio', 'Minibiografia'],
  ];

})(Lauda);
