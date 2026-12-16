/* Prelo — metas do autor: por palavras, capítulos e livros, com registro por sessão e reprogramação suave */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var G = (L.Goals = {});
  var KEY = 'lauda.goals';
  var MAX_SESSIONS = 90, IDLE_NEW_SESSION = 4 * 3600 * 1000;
  G.CHAPTER_MIN_WORDS = 300;       // um capítulo "conta" quando passa deste tamanho
  G.METRICS = ['words', 'chapters', 'books'];
  G.PERIODS = [['session', 'a cada sessão'], ['week', 'por semana'], ['month', 'por mês'], ['year', 'por ano']];

  var DEFAULT = {
    v: 1,
    cfg: { words: { on: true, n: 500 }, chapters: { on: false, n: 1 }, books: { on: false, n: 1, period: 'month' }, reschedule: true },
    debt: { words: 0, chapters: 0, books: 0 },
    finished: [],      // [{ t, id }] livros marcados como concluídos
    sessions: [],
    configured: false, // o autor já passou pela tela de metas
  };
  var D = null, session = null, timer = null;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* ignora */ }
    D = clone(DEFAULT);
    if (raw && typeof raw === 'object') {
      D.cfg = Object.assign(D.cfg, raw.cfg || {});
      ['words', 'chapters', 'books'].forEach(function (m) { D.cfg[m] = Object.assign({}, DEFAULT.cfg[m], (raw.cfg || {})[m] || {}); });
      D.debt = Object.assign(D.debt, raw.debt || {});
      D.finished = raw.finished || []; D.sessions = raw.sessions || []; D.configured = !!raw.configured;
    }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* ignora */ } }
  function saveSoon() { clearTimeout(timer); timer = setTimeout(save, 600); }
  G.flush = function () { clearTimeout(timer); if (D) save(); };

  /* ---------- períodos ---------- */
  function periodStart(period, now) {
    var d = new Date(now || Date.now());
    if (period === 'week') { var wd = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - wd); return d.getTime(); }
    if (period === 'month') return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    if (period === 'year') return new Date(d.getFullYear(), 0, 1).getTime();
    return session ? session.start : Date.now();
  }
  G.periodName = function (p) { var f = G.PERIODS.filter(function (x) { return x[0] === p; })[0]; return f ? f[1] : p; };

  /* ---------- configuração ---------- */
  G.cfg = function () { return D.cfg; };
  G.isConfigured = function () { return D.configured; };
  G.anyOn = function () { return G.METRICS.some(function (m) { return D.cfg[m].on; }); };
  G.setCfg = function (cfg) {
    D.cfg = clone(cfg); D.configured = true;
    G.METRICS.forEach(function (m) { D.cfg[m].n = Math.max(1, Math.round(+D.cfg[m].n || 1)); });
    D.debt = { words: 0, chapters: 0, books: 0 };
    if (session) { session.tg = targets(); session.base = {}; G.METRICS.forEach(function (m) { session.base[m] = D.cfg[m].on ? D.cfg[m].n : 0; }); session.bp = D.cfg.books.period; }
    save();
  };

  /* ---------- metas e reprogramação ---------- */
  function perSession(m) { return m !== 'books' || D.cfg.books.period === 'session'; }
  function carry(m) {
    if (!D.cfg.reschedule || !D.cfg[m].on || !perSession(m)) return 0;
    var base = D.cfg[m].n, debt = D.debt[m] || 0;
    if (debt <= 0) return 0;
    if (m === 'words') return Math.min(Math.round(debt / 3 / 10) * 10, Math.floor(base / 2 / 10) * 10);
    return Math.min(Math.ceil(debt / 3), Math.ceil(base / 2));
  }
  G.carry = carry;
  function targets() { var t = {}; G.METRICS.forEach(function (m) { t[m] = D.cfg[m].on ? D.cfg[m].n + carry(m) : 0; }); return t; }
  G.target = function (m) { return D.cfg[m].on ? D.cfg[m].n + carry(m) : 0; };

  function settle(s) {
    if (s.settled) return;
    s.settled = true;
    if (!s.active) return;
    var base = s.base || {};
    G.METRICS.forEach(function (m) {
      if (!base[m] || !(m !== 'books' || s.bp === 'session')) return;
      var got = s[m] || 0, deficit = base[m] - got;
      D.debt[m] = Math.max(0, Math.min(base[m] * 2, (D.debt[m] || 0) + deficit));
    });
  }

  /* ---------- sessões ---------- */
  G.begin = function () {
    if (!D) load();
    // fecha e contabiliza o que ficou pendente; descarta sessões sem livro aberto
    D.sessions.forEach(settle);
    D.sessions = D.sessions.filter(function (s) { return s.active; }).slice(-MAX_SESSIONS);
    var base = {}; G.METRICS.forEach(function (m) { base[m] = D.cfg[m].on ? D.cfg[m].n : 0; });
    session = { id: L.uid(), start: Date.now(), last: Date.now(), words: 0, chapters: 0, books: 0, active: false, settled: false, base: base, bp: D.cfg.books.period, tg: null, ch: [] };
    session.tg = targets();
    D.sessions.push(session);
    save();
    return session;
  };
  G.session = function () { return session; };
  G.activate = function () { if (session && !session.active) { session.active = true; saveSoon(); } };
  G.touch = function () {
    if (!session) return;
    var now = Date.now();
    if (session.active && now - session.last > IDLE_NEW_SESSION) { G.begin(); G.activate(); return; }
    session.last = now;
  };
  G.addWords = function (n) { if (!session || n <= 0) return; session.words += n; session.active = true; session.last = Date.now(); saveSoon(); };
  G.addChapter = function (partId) {
    if (!session) return false;
    if (session.ch.indexOf(partId) >= 0) return false;
    session.ch.push(partId); session.chapters++; session.active = true; saveSoon(); return true;
  };
  G.removeChapter = function (partId) { if (!session) return; var i = session.ch.indexOf(partId); if (i >= 0) { session.ch.splice(i, 1); session.chapters = Math.max(0, session.chapters - 1); saveSoon(); } };

  /* ---------- livros concluídos ---------- */
  G.markFinished = function (bookId, yes) {
    D.finished = D.finished.filter(function (f) { return f.id !== bookId; });
    if (yes) { D.finished.push({ t: Date.now(), id: bookId }); if (session) { session.books++; session.active = true; } }
    else if (session) session.books = Math.max(0, session.books - 1);
    save();
  };
  G.isFinished = function (bookId) { return D.finished.some(function (f) { return f.id === bookId; }); };
  function finishedSince(t) { return D.finished.filter(function (f) { return f.t >= t; }).length; }

  /* ---------- progresso ---------- */
  G.progress = function (m) {
    if (!D.cfg[m].on) return null;
    var got, tg = G.target(m), base = D.cfg[m].n;
    if (m === 'words') got = session ? session.words : 0;
    else if (m === 'chapters') got = session ? session.chapters : 0;
    else got = D.cfg.books.period === 'session' ? (session ? session.books : 0) : finishedSince(periodStart(D.cfg.books.period));
    return { metric: m, got: got, target: tg, base: base, carry: tg - base, pct: tg ? Math.min(1, got / tg) : 0, done: got >= tg };
  };
  G.summary = function () { return G.METRICS.map(G.progress).filter(Boolean); };
  G.history = function (n) { return D.sessions.filter(function (s) { return s.active && s !== session; }).slice(-(n || 14)).reverse(); };
  G.streak = function () {
    var list = D.sessions.filter(function (s) { return s.active && s !== session; }).reverse(), n = 0;
    for (var i = 0; i < list.length; i++) { if (sessionMet(list[i])) n++; else break; }
    return n;
  };
  function sessionMet(s) {
    var ok = false, any = false;
    G.METRICS.forEach(function (m) { var t = s.tg && s.tg[m]; if (!t || !(m !== 'books' || s.bp === 'session')) return; any = true; if ((s[m] || 0) >= t) ok = true; });
    return any ? ok : (s.words > 0);
  }
  G.sessionMet = sessionMet;
  G.debtInfo = function () { var r = {}; G.METRICS.forEach(function (m) { r[m] = carry(m); }); return r; };

  /* ---------- texto ---------- */
  G.label = function (m, n) {
    if (m === 'words') return n === 1 ? 'palavra' : 'palavras';
    if (m === 'chapters') return n === 1 ? 'capítulo' : 'capítulos';
    return n === 1 ? 'livro' : 'livros';
  };

  load();
})(Lauda);
