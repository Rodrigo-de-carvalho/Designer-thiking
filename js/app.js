/* ============================================================
   VISION FINANCE — lógica da aplicação (vanilla JS)
   Persistência via localStorage (sem banco de dados).
   ============================================================ */

(function () {
  'use strict';

  const STORAGE_KEY = 'visionFinance.v1';

  /* ---------------- Estado ---------------- */
  let state = {
    user: null,            // { name, initialBalance }
    transactions: [],      // { id, type, amount, category, description, date }
    goals: [],             // { id, title, target, saved, color, deadline }
    bills: [],             // { id, name, amount, dueDate, paid }
    achievements: [],      // ids desbloqueados
    theme: 'dark',
  };

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) state = Object.assign(state, JSON.parse(raw));
    } catch (e) { /* ignora */ }
  }

  /* ---------------- Helpers ---------------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function brl(value) {
    return (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function brlShort(value) {
    return (value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  // converte texto digitado em número, lidando com formato BR (vírgula decimal,
  // ponto de milhar) e também US (ponto decimal). Ex.: "1.234,56", "10.000", "1234.56".
  function parseMoney(str) {
    if (typeof str === 'number') return str;
    if (!str) return 0;
    let s = String(str).trim().replace(/[R$\s]/g, '');
    if (s === '') return 0;
    if (s.indexOf(',') > -1) {
      // tem vírgula: formato BR -> ponto é milhar, vírgula é decimal
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // só pontos: decide entre decimal e separador de milhar
      const parts = s.split('.');
      if (parts.length > 2) {
        s = parts.join(''); // vários pontos = milhares (ex.: 1.234.567)
      } else if (parts.length === 2 && parts[1].length === 3) {
        s = parts.join(''); // ex.: "10.000" = dez mil
      }
      // senão mantém como decimal (ex.: "10.50", "1234.56")
    }
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  }
  function cat(id) {
    return ALL_CATEGORIES[id] || { label: 'Outros', icon: '📦', color: '#64748b' };
  }
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function fmtDate(iso) {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  }
  function fmtDateLong(iso) {
    const d = new Date(iso + 'T00:00:00');
    const today = todayISO();
    if (iso === today) return 'Hoje';
    const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (iso === yest) return 'Ontem';
    return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  }
  function monthKey(iso) { return iso.slice(0, 7); }
  function currentMonth() { return todayISO().slice(0, 7); }
  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------------- Cálculos ---------------- */
  function totalIncome(txs) { return txs.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0); }
  function totalExpense(txs) { return txs.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0); }
  function balance() {
    const base = state.user ? state.user.initialBalance : 0;
    return base + totalIncome(state.transactions) - totalExpense(state.transactions);
  }
  function monthTxs(mk) { return state.transactions.filter(t => monthKey(t.date) === mk); }

  /* ============================================================
     NAVEGAÇÃO ENTRE TELAS
     ============================================================ */
  function showScreen(id) {
    $$('.screen').forEach(s => s.classList.remove('active'));
    $('#' + id).classList.add('active');
    window.scrollTo(0, 0);
  }

  let currentView = 'dashboard';
  const VIEW_META = {
    dashboard:  { title: 'Visão geral',          sub: 'Resumo das suas finanças' },
    gastos:     { title: 'Controle de gastos',   sub: 'Suas receitas e despesas' },
    metas:      { title: 'Metas financeiras',    sub: 'Planeje e realize seus objetivos' },
    contas:     { title: 'Contas a pagar',       sub: 'Não perca nenhum vencimento' },
    relatorios: { title: 'Relatórios',           sub: 'Entenda seus hábitos financeiros' },
    educacao:   { title: 'Educação financeira',  sub: 'Aprenda a cuidar do seu dinheiro' },
  };

  function navigate(view) {
    currentView = view;
    $$('.nav-item[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    $$('.view').forEach(v => v.classList.add('hidden'));
    $('#view-' + view).classList.remove('hidden');
    $('#page-title').textContent = VIEW_META[view].title;
    $('#page-sub').textContent = VIEW_META[view].sub;
    renderView(view);
    closeSidebar();
  }

  function renderView(view) {
    ({
      dashboard: renderDashboard,
      gastos: renderGastos,
      metas: renderMetas,
      contas: renderContas,
      relatorios: renderRelatorios,
      educacao: renderEducacao,
    })[view]();
  }

  function refreshAll() {
    renderView(currentView);
    updateBadges();
  }

  function updateBadges() {
    const pending = state.bills.filter(b => !b.paid).length;
    const badge = $('#badge-contas');
    if (pending > 0) { badge.textContent = pending; badge.classList.remove('hidden'); }
    else badge.classList.add('hidden');
  }

  /* ============================================================
     VIEW: DASHBOARD
     ============================================================ */
  function renderDashboard() {
    const el = $('#view-dashboard');
    const mk = currentMonth();
    const mtx = monthTxs(mk);
    const inc = totalIncome(mtx);
    const exp = totalExpense(mtx);
    const bal = balance();
    const saved = inc - exp;
    const savingsRate = inc > 0 ? Math.round((saved / inc) * 100) : 0;

    const recent = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 6);
    const activeGoals = state.goals.slice(0, 3);
    const byCat = expenseByCategory(mtx);

    const firstName = state.user.name.split(' ')[0];

    el.innerHTML = `
      <div class="grid g-dash">
        <div class="hero">
          <div class="h-label">Olá, ${escapeHtml(firstName)} 👋 · Saldo total</div>
          <div class="h-balance"><span class="cur">R$</span>${brlShort(bal)}</div>
          <div class="h-meta">
            <div class="m"><span><i class="dot" style="background:var(--positive)"></i>Receitas (mês)</span><b class="pos">${brl(inc)}</b></div>
            <div class="m"><span><i class="dot" style="background:var(--negative)"></i>Despesas (mês)</span><b class="neg">${brl(exp)}</b></div>
            <div class="m"><span><i class="dot" style="background:var(--accent)"></i>Economia (mês)</span><b>${brl(saved)}</b></div>
          </div>
        </div>
        <div class="card">
          <div class="section-title">Taxa de economia</div>
          <div class="donut-wrap" style="justify-content:center">
            ${ringSVG(Math.max(0, Math.min(100, savingsRate)), 120, 12, savingsRate >= 20 ? 'var(--positive)' : (savingsRate >= 0 ? 'var(--accent)' : 'var(--negative)'))}
          </div>
          <p class="muted-soft" style="font-size:12.5px;text-align:center;margin-top:14px;line-height:1.5">
            ${savingsRate >= 20 ? '🎉 Excelente! Você está guardando bem.' : (savingsRate >= 0 ? 'Tente chegar nos 20% de economia.' : '⚠️ Você gastou mais do que recebeu este mês.')}
          </p>
        </div>
      </div>

      <div class="grid g4" style="margin-top:18px">
        ${statCard('💼', 'Receitas no mês', brl(inc), 'var(--positive-soft)', 'pos', mtx.filter(t=>t.type==='income').length + ' entradas')}
        ${statCard('🛒', 'Despesas no mês', brl(exp), 'var(--negative-soft)', 'neg', mtx.filter(t=>t.type==='expense').length + ' saídas')}
        ${statCard('🎯', 'Metas ativas', String(state.goals.filter(g=>g.saved<g.target).length), 'var(--accent-soft)', '', state.goals.length + ' no total')}
        ${statCard('🧾', 'Contas pendentes', String(state.bills.filter(b=>!b.paid).length), 'var(--warn-soft)', '', 'a pagar')}
      </div>

      <div class="grid g-dash" style="margin-top:18px">
        <div class="card">
          <div class="section-title">Movimentações recentes <span class="spacer"></span>
            <button class="btn ghost" data-goto="gastos" style="font-size:13px;padding:6px 10px">Ver tudo →</button>
          </div>
          <div class="tx-list">
            ${recent.length ? recent.map(txRow).join('') : emptyInline('💸', 'Nenhuma movimentação ainda', 'Clique em “Nova movimentação” para começar.')}
          </div>
        </div>
        <div class="col" style="gap:18px">
          <div class="card">
            <div class="section-title">Gastos por categoria</div>
            ${byCat.length ? donutChart(byCat, exp) : emptyInline('📊', 'Sem gastos no mês', 'Seus gastos aparecerão aqui em um gráfico.')}
          </div>
          <div class="card">
            <div class="section-title">Suas metas <span class="spacer"></span>
              <button class="btn ghost" data-goto="metas" style="font-size:13px;padding:6px 10px">Ver →</button>
            </div>
            ${activeGoals.length ? activeGoals.map(goalMini).join('') : emptyInline('🎯', 'Nenhuma meta', 'Defina um objetivo financeiro.')}
          </div>
        </div>
      </div>
    `;
    el.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => navigate(b.dataset.goto)));
    animateBars();
  }

  function statCard(icon, label, value, bg, valClass, sub) {
    return `<div class="stat-card">
      <div class="s-ic" style="background:${bg}">${icon}</div>
      <div class="s-label">${label}</div>
      <div class="s-value ${valClass}">${value}</div>
      <div class="s-trend muted-soft">${sub}</div>
    </div>`;
  }

  function goalMini(g) {
    const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
    return `<div style="margin-bottom:14px">
      <div class="row" style="justify-content:space-between;margin-bottom:7px">
        <b style="font-size:13.5px">${escapeHtml(g.title)}</b>
        <span class="muted-soft" style="font-size:12.5px">${pct}%</span>
      </div>
      <div class="bar"><i style="width:${pct}%;background:linear-gradient(90deg,${g.color},${g.color})"></i></div>
      <div class="row" style="justify-content:space-between;margin-top:6px">
        <span class="muted-soft" style="font-size:12px">${brl(g.saved)}</span>
        <span class="muted-soft" style="font-size:12px">${brl(g.target)}</span>
      </div>
    </div>`;
  }

  /* ============================================================
     VIEW: CONTROLE DE GASTOS
     ============================================================ */
  let gastoFilter = 'all';

  function renderGastos() {
    const el = $('#view-gastos');
    let txs = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    if (gastoFilter === 'income') txs = txs.filter(t => t.type === 'income');
    if (gastoFilter === 'expense') txs = txs.filter(t => t.type === 'expense');

    const inc = totalIncome(state.transactions);
    const exp = totalExpense(state.transactions);

    // agrupa por data
    const groups = {};
    txs.forEach(t => { (groups[t.date] = groups[t.date] || []).push(t); });
    const dates = Object.keys(groups).sort((a, b) => b.localeCompare(a));

    el.innerHTML = `
      <div class="grid g3">
        ${statCard('📈', 'Total de receitas', brl(inc), 'var(--positive-soft)', 'pos', '')}
        ${statCard('📉', 'Total de despesas', brl(exp), 'var(--negative-soft)', 'neg', '')}
        ${statCard('💰', 'Saldo das movimentações', brl(inc - exp), 'var(--accent-soft)', (inc-exp)>=0?'pos':'neg', '')}
      </div>

      <div class="row wrap" style="justify-content:space-between;margin:24px 0 16px">
        <div class="chips">
          <button class="chip ${gastoFilter==='all'?'active':''}" data-filter="all">Todas</button>
          <button class="chip ${gastoFilter==='income'?'active':''}" data-filter="income">Receitas</button>
          <button class="chip ${gastoFilter==='expense'?'active':''}" data-filter="expense">Despesas</button>
        </div>
        <button class="btn primary" data-new-tx>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          Adicionar
        </button>
      </div>

      <div class="card">
        ${dates.length ? dates.map(d => `
          <div class="date-group-label">${fmtDateLong(d)}</div>
          <div class="tx-list">${groups[d].map(txRow).join('')}</div>
        `).join('') : empty('💸', 'Nenhuma movimentação', 'Registre suas receitas e despesas para acompanhar seu dinheiro.', 'Adicionar movimentação', 'new-tx')}
      </div>
    `;

    el.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => { gastoFilter = b.dataset.filter; renderGastos(); }));
    el.querySelectorAll('[data-new-tx]').forEach(b => b.addEventListener('click', () => openTxModal()));
    bindTxDelete(el);
  }

  function txRow(t) {
    const c = cat(t.category);
    const sign = t.type === 'income' ? '+' : '−';
    const cls = t.type === 'income' ? 'pos' : 'neg';
    return `<div class="tx-item">
      <div class="tx-ic" style="background:${c.color}22;color:${c.color}">${c.icon}</div>
      <div class="tx-main">
        <b>${escapeHtml(t.description || c.label)}</b>
        <span>${c.label} · ${fmtDate(t.date)}</span>
      </div>
      <div class="tx-amount ${cls}">${sign} ${brl(t.amount)}</div>
      <button class="tx-del" data-del-tx="${t.id}" aria-label="Excluir">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
      </button>
    </div>`;
  }

  function bindTxDelete(root) {
    root.querySelectorAll('[data-del-tx]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.delTx;
      state.transactions = state.transactions.filter(t => t.id !== id);
      save(); refreshAll(); toast('🗑️', 'Movimentação removida');
    }));
  }

  /* ============================================================
     VIEW: METAS
     ============================================================ */
  function renderMetas() {
    const el = $('#view-metas');
    const totalSaved = state.goals.reduce((a, g) => a + g.saved, 0);
    const totalTarget = state.goals.reduce((a, g) => a + g.target, 0);

    el.innerHTML = `
      <div class="row wrap" style="justify-content:space-between;margin-bottom:18px">
        <div class="alert info" style="flex:1;min-width:260px">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
          <span>Defina objetivos como uma viagem, um notebook ou uma reserva de emergência. Acompanhar o progresso ajuda a manter o foco!</span>
        </div>
        <button class="btn primary" data-new-goal>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          Nova meta
        </button>
      </div>

      ${state.goals.length ? `
        <div class="grid g3" style="margin-bottom:18px">
          ${statCard('🎯', 'Total de metas', String(state.goals.length), 'var(--accent-soft)', '', '')}
          ${statCard('🐷', 'Já guardado', brl(totalSaved), 'var(--positive-soft)', 'pos', '')}
          ${statCard('🏁', 'Objetivo total', brl(totalTarget), 'var(--surface-3)', '', '')}
        </div>
        <div class="grid g3">${state.goals.map(goalCard).join('')}</div>
      ` : empty('🎯', 'Nenhuma meta ainda', 'Crie sua primeira meta financeira e comece a planejar seus sonhos.', 'Criar primeira meta', 'new-goal')}
    `;

    el.querySelectorAll('[data-new-goal]').forEach(b => b.addEventListener('click', () => openGoalModal()));
    el.querySelectorAll('[data-add-goal]').forEach(b => b.addEventListener('click', () => openContributeModal(b.dataset.addGoal)));
    el.querySelectorAll('[data-del-goal]').forEach(b => b.addEventListener('click', () => {
      state.goals = state.goals.filter(g => g.id !== b.dataset.delGoal);
      save(); refreshAll(); toast('🗑️', 'Meta removida');
    }));
    setTimeout(animateRings, 30);
  }

  function goalCard(g) {
    const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
    const done = g.saved >= g.target && g.target > 0;
    const remaining = Math.max(0, g.target - g.saved);
    return `<div class="goal-card">
      ${done ? '<span class="goal-done-badge">✓ Concluída</span>' : ''}
      <div class="goal-top">
        <div class="goal-ring">${ringSVG(pct, 76, 8, g.color)}</div>
        <div class="goal-info">
          <b>${escapeHtml(g.title)}</b>
          <span>${g.deadline ? 'até ' + fmtDate(g.deadline) : 'sem prazo'}</span>
        </div>
      </div>
      <div class="goal-amounts">
        <span class="saved" style="color:${g.color}">${brl(g.saved)}</span>
        <span class="target">de ${brl(g.target)}</span>
      </div>
      <div class="bar"><i style="width:${pct}%;background:${g.color}"></i></div>
      <p class="muted-soft" style="font-size:12.5px;margin-top:-4px">${done ? '🎉 Parabéns, objetivo alcançado!' : 'Faltam ' + brl(remaining)}</p>
      <div class="goal-actions">
        <button class="btn primary" style="flex:1" data-add-goal="${g.id}" ${done?'disabled':''}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          Guardar
        </button>
        <button class="icon-btn" data-del-goal="${g.id}" aria-label="Excluir meta">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
        </button>
      </div>
    </div>`;
  }

  /* ============================================================
     VIEW: CONTAS A PAGAR
     ============================================================ */
  function renderContas() {
    const el = $('#view-contas');
    const bills = [...state.bills].sort((a, b) => (a.paid - b.paid) || a.dueDate.localeCompare(b.dueDate));
    const today = todayISO();
    const overdue = state.bills.filter(b => !b.paid && b.dueDate < today);
    const soon = state.bills.filter(b => !b.paid && b.dueDate >= today && b.dueDate <= new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
    const totalPending = state.bills.filter(b => !b.paid).reduce((a, b) => a + b.amount, 0);

    let alerts = '';
    if (overdue.length) alerts += `<div class="alert danger" style="margin-bottom:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg><span><b>${overdue.length} conta(s) vencida(s)!</b> Regularize o quanto antes para evitar juros.</span></div>`;
    if (soon.length) alerts += `<div class="alert warn" style="margin-bottom:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg><span><b>${soon.length} conta(s) vencem em breve.</b> Fique atento aos próximos dias.</span></div>`;

    el.innerHTML = `
      ${alerts}
      <div class="row wrap" style="justify-content:space-between;margin-bottom:18px">
        <div class="alert info" style="flex:1;min-width:240px">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
          <span>Total a pagar: <b>${brl(totalPending)}</b></span>
        </div>
        <button class="btn primary" data-new-bill>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          Nova conta
        </button>
      </div>

      <div class="card">
        ${bills.length ? `<div class="col" style="gap:10px">${bills.map(billRow).join('')}</div>`
          : empty('🧾', 'Nenhuma conta cadastrada', 'Cadastre suas contas com data de vencimento e receba alertas.', 'Cadastrar conta', 'new-bill')}
      </div>
    `;

    el.querySelectorAll('[data-new-bill]').forEach(b => b.addEventListener('click', () => openBillModal()));
    el.querySelectorAll('[data-toggle-bill]').forEach(b => b.addEventListener('click', () => {
      const bill = state.bills.find(x => x.id === b.dataset.toggleBill);
      if (bill) {
        bill.paid = !bill.paid;
        // ao pagar, registra como despesa automaticamente
        if (bill.paid) {
          state.transactions.push({ id: uid(), type: 'expense', amount: bill.amount, category: 'contas', description: bill.name, date: todayISO() });
          toast('✅', `"${bill.name}" paga e registrada`);
        }
        save(); refreshAll();
      }
    }));
    el.querySelectorAll('[data-del-bill]').forEach(b => b.addEventListener('click', () => {
      state.bills = state.bills.filter(x => x.id !== b.dataset.delBill);
      save(); refreshAll(); toast('🗑️', 'Conta removida');
    }));
  }

  function billRow(b) {
    const today = todayISO();
    const isOverdue = !b.paid && b.dueDate < today;
    const dueColor = b.paid ? 'var(--text-3)' : (isOverdue ? 'var(--negative)' : 'var(--text-2)');
    return `<div class="bill-item">
      <button class="bill-check ${b.paid ? 'checked' : ''}" data-toggle-bill="${b.id}" aria-label="Marcar como paga">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg>
      </button>
      <div class="bill-main ${b.paid ? 'paid' : ''}">
        <b>${escapeHtml(b.name)}</b>
        <div class="bill-due" style="color:${dueColor}">
          ${b.paid ? '✓ Paga' : (isOverdue ? '⚠️ Venceu em ' + fmtDate(b.dueDate) : 'Vence em ' + fmtDate(b.dueDate))}
        </div>
      </div>
      <div class="tx-amount">${brl(b.amount)}</div>
      <button class="icon-btn" data-del-bill="${b.id}" aria-label="Excluir">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
      </button>
    </div>`;
  }

  /* ============================================================
     VIEW: RELATÓRIOS
     ============================================================ */
  function renderRelatorios() {
    const el = $('#view-relatorios');
    const mk = currentMonth();
    const mtx = monthTxs(mk);
    const byCat = expenseByCategory(mtx);
    const exp = totalExpense(mtx);
    const months = lastMonthsData(6);
    const maxVal = Math.max(1, ...months.map(m => Math.max(m.inc, m.exp)));

    el.innerHTML = `
      <div class="grid g2">
        <div class="card">
          <div class="section-title">Receitas x Despesas (6 meses)</div>
          <div class="barchart">
            ${months.map(m => `
              <div class="bc-col">
                <div class="bc-bars">
                  <div class="bc-bar inc" data-h="${(m.inc / maxVal) * 100}" title="Receitas: ${brl(m.inc)}"></div>
                  <div class="bc-bar exp" data-h="${(m.exp / maxVal) * 100}" title="Despesas: ${brl(m.exp)}"></div>
                </div>
                <div class="bc-label">${m.label}</div>
              </div>
            `).join('')}
          </div>
          <div class="row" style="gap:18px;margin-top:14px;justify-content:center;font-size:12.5px">
            <span class="row" style="gap:6px"><i class="dot" style="background:var(--positive)"></i>Receitas</span>
            <span class="row" style="gap:6px"><i class="dot" style="background:var(--negative)"></i>Despesas</span>
          </div>
        </div>

        <div class="card">
          <div class="section-title">Gastos por categoria (mês)</div>
          ${byCat.length ? donutChart(byCat, exp) : emptyInline('📊', 'Sem gastos no mês', 'Adicione despesas para ver a distribuição.')}
        </div>
      </div>

      <div class="card" style="margin-top:18px">
        <div class="section-title">Maiores gastos do mês</div>
        ${byCat.length ? `<div class="col" style="gap:14px;margin-top:6px">
          ${byCat.slice(0, 6).map(c => {
            const pct = exp > 0 ? Math.round((c.value / exp) * 100) : 0;
            return `<div>
              <div class="row" style="justify-content:space-between;margin-bottom:6px">
                <span class="row" style="gap:8px"><span style="font-size:16px">${c.icon}</span><b style="font-size:13.5px">${c.label}</b></span>
                <span><b>${brl(c.value)}</b> <span class="muted-soft" style="font-size:12px">· ${pct}%</span></span>
              </div>
              <div class="bar"><i style="width:${pct}%;background:${c.color}"></i></div>
            </div>`;
          }).join('')}
        </div>` : emptyInline('🏆', 'Nada para mostrar', 'Seus maiores gastos aparecerão aqui.')}
      </div>
    `;
    animateBars();
  }

  function expenseByCategory(txs) {
    const map = {};
    txs.filter(t => t.type === 'expense').forEach(t => { map[t.category] = (map[t.category] || 0) + t.amount; });
    return Object.keys(map).map(id => ({ id, value: map[id], ...cat(id) })).sort((a, b) => b.value - a.value);
  }

  function lastMonthsData(n) {
    const out = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mk = d.toISOString().slice(0, 7);
      const txs = monthTxs(mk);
      out.push({
        label: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
        inc: totalIncome(txs),
        exp: totalExpense(txs),
      });
    }
    return out;
  }

  /* ============================================================
     VIEW: EDUCAÇÃO FINANCEIRA
     ============================================================ */
  function renderEducacao() {
    const el = $('#view-educacao');
    const mk = currentMonth();
    const inc = totalIncome(monthTxs(mk));
    const baseIncome = inc > 0 ? inc : (state.user ? state.user.initialBalance : 0);

    el.innerHTML = `
      <div class="card pad-lg" style="margin-bottom:18px">
        <div class="section-title">🧮 Calculadora 50 / 30 / 20</div>
        <p class="muted" style="font-size:13.5px;margin-bottom:16px;line-height:1.55">
          Um método simples para organizar sua renda. Informe quanto você recebe por mês e veja a divisão ideal.
        </p>
        <div class="field" style="max-width:280px">
          <label for="calc-income">Sua renda mensal</label>
          <div class="input-money"><span class="cur">R$</span><input class="input" id="calc-income" inputmode="decimal" value="${baseIncome ? brlShort(baseIncome) : ''}" placeholder="0,00" /></div>
        </div>
        <div class="calc-result" id="calc-result"></div>
      </div>

      <div class="section-title">📚 Dicas para a sua vida financeira</div>
      <div class="grid g3">
        ${FINANCE_TIPS.map(t => `<div class="tip-card"><div class="t-ic">${t.icon}</div><h3>${t.title}</h3><p>${t.text}</p></div>`).join('')}
      </div>

      <div class="section-title" style="margin-top:26px">🏅 Suas conquistas</div>
      <div class="grid g3">
        ${ACHIEVEMENTS.map(a => {
          const unlocked = state.achievements.includes(a.id);
          return `<div class="ach ${unlocked ? '' : 'locked'}"><div class="a-ic">${a.icon}</div><div class="a-info"><b>${a.title}</b><span>${a.desc}</span></div></div>`;
        }).join('')}
      </div>
    `;

    const input = $('#calc-income', el);
    const calc = () => {
      const v = parseMoney(input.value);
      $('#calc-result', el).innerHTML = `
        ${calcBox('50%', v * 0.5, 'Necessidades', 'var(--accent-soft)', 'var(--accent)')}
        ${calcBox('30%', v * 0.3, 'Desejos', 'var(--warn-soft)', 'var(--warn)')}
        ${calcBox('20%', v * 0.2, 'Poupança', 'var(--positive-soft)', 'var(--positive)')}
      `;
    };
    input.addEventListener('input', calc);
    calc();
  }

  function calcBox(pct, val, name, bg, color) {
    return `<div class="calc-box" style="background:${bg}">
      <div class="cb-pct" style="color:${color}">${pct}</div>
      <div class="cb-val">${brl(val)}</div>
      <div class="cb-name">${name}</div>
    </div>`;
  }

  /* ============================================================
     GRÁFICOS (SVG / CSS puro)
     ============================================================ */
  function ringSVG(pct, size, stroke, color) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const off = c - (Math.min(100, Math.max(0, pct)) / 100) * c;
    return `<div class="ring" style="width:${size}px;height:${size}px">
      <svg width="${size}" height="${size}">
        <circle class="ring-bg" cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke-width="${stroke}"/>
        <circle class="ring-fg" cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
          stroke-dasharray="${c}" stroke-dashoffset="${c}" data-offset="${off}"/>
      </svg>
      <span class="ring-label" style="font-size:${size>100?'18px':'13px'}">${pct}%</span>
    </div>`;
  }

  function animateRings() {
    $$('.ring-fg').forEach(c => {
      const off = c.getAttribute('data-offset');
      requestAnimationFrame(() => { c.style.strokeDashoffset = off; });
    });
  }
  function animateBars() {
    setTimeout(() => {
      $$('.bc-bar').forEach(b => { b.style.height = (b.dataset.h || 0) + '%'; });
      $$('.bar > i').forEach(i => { /* já tem width inline */ });
    }, 30);
    animateRings();
  }

  // donut com conic-gradient
  function donutChart(items, total) {
    let acc = 0;
    const stops = items.map(it => {
      const start = total > 0 ? (acc / total) * 360 : 0;
      acc += it.value;
      const end = total > 0 ? (acc / total) * 360 : 0;
      return `${it.color} ${start}deg ${end}deg`;
    }).join(', ');
    const size = 150;
    return `<div class="donut-wrap">
      <div class="donut" style="width:${size}px;height:${size}px;border-radius:50%;background:conic-gradient(${stops})">
        <div class="donut-center" style="inset:26px;background:var(--surface);border-radius:50%">
          <div><span>Total</span><b>${brl(total)}</b></div>
        </div>
      </div>
      <div class="legend">
        ${items.slice(0, 6).map(it => {
          const pct = total > 0 ? Math.round((it.value / total) * 100) : 0;
          return `<div class="legend-item">
            <span class="lg-dot" style="background:${it.color}"></span>
            <span class="lg-name">${it.icon} ${it.label}</span>
            <span class="lg-val">${brl(it.value)}</span>
            <span class="lg-pct">${pct}%</span>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  /* ============================================================
     ESTADOS VAZIOS
     ============================================================ */
  function empty(icon, title, text, btnLabel, action) {
    return `<div class="empty">
      <div class="e-ic">${icon}</div>
      <h3>${title}</h3>
      <p>${text}</p>
      ${btnLabel ? `<button class="btn primary" data-${action}>${btnLabel}</button>` : ''}
    </div>`;
  }
  function emptyInline(icon, title, text) {
    return `<div class="empty" style="padding:30px 16px"><div class="e-ic" style="font-size:34px">${icon}</div><h3>${title}</h3><p style="margin-bottom:0">${text}</p></div>`;
  }

  /* ============================================================
     MODAIS
     ============================================================ */
  function openModal(html) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-overlay">${html}</div>`;
    const overlay = $('.modal-overlay', root);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closeModal(); });
    document.addEventListener('keydown', escClose);
    return root;
  }
  function closeModal() { $('#modal-root').innerHTML = ''; document.removeEventListener('keydown', escClose); }
  function escClose(e) { if (e.key === 'Escape') closeModal(); }

  // ---- Modal: nova transação ----
  let txType = 'expense';
  let txCatSel = null;

  function openTxModal() {
    txType = 'expense';
    txCatSel = null;
    const cats = txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    openModal(`
      <div class="modal">
        <div class="modal-head"><h2>Nova movimentação</h2><button class="icon-btn" id="m-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
        <div class="modal-body">
          <div class="seg">
            <button class="expense active" data-type="expense">📉 Despesa</button>
            <button class="income" data-type="income">📈 Receita</button>
          </div>
          <div class="field">
            <label>Valor</label>
            <div class="input-money"><span class="cur">R$</span><input class="input" id="m-amount" inputmode="decimal" placeholder="0,00" autofocus /></div>
          </div>
          <div class="field">
            <label>Categoria</label>
            <div class="cat-grid" id="m-cats">${cats.map(catPick).join('')}</div>
          </div>
          <div class="field">
            <label>Descrição (opcional)</label>
            <input class="input" id="m-desc" placeholder="Ex.: Almoço no RU" />
          </div>
          <div class="field">
            <label>Data</label>
            <input class="input" id="m-date" type="date" value="${todayISO()}" />
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn block" id="m-cancel">Cancelar</button>
          <button class="btn primary block" id="m-save">Salvar</button>
        </div>
      </div>
    `);

    const refreshCats = () => {
      const list = txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      $('#m-cats').innerHTML = list.map(catPick).join('');
      bindCatPick();
    };
    const bindCatPick = () => {
      $$('#m-cats .cat-pick').forEach(b => b.addEventListener('click', () => {
        txCatSel = b.dataset.cat;
        $$('#m-cats .cat-pick').forEach(x => x.classList.toggle('sel', x === b));
      }));
    };
    bindCatPick();

    $$('.seg button').forEach(b => b.addEventListener('click', () => {
      txType = b.dataset.type;
      $$('.seg button').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      txCatSel = null;
      refreshCats();
    }));

    $('#m-close').addEventListener('click', closeModal);
    $('#m-cancel').addEventListener('click', closeModal);
    $('#m-save').addEventListener('click', saveTx);
    $('#m-amount').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveTx(); });
  }

  function catPick(c) {
    return `<button type="button" class="cat-pick" data-cat="${c.id}"><span class="cp-ic">${c.icon}</span><span class="cp-name">${c.label}</span></button>`;
  }

  function saveTx() {
    const amount = parseMoney($('#m-amount').value);
    if (amount <= 0) { toast('⚠️', 'Informe um valor válido'); $('#m-amount').focus(); return; }
    if (!txCatSel) { toast('⚠️', 'Escolha uma categoria'); return; }
    state.transactions.push({
      id: uid(), type: txType, amount,
      category: txCatSel,
      description: $('#m-desc').value.trim(),
      date: $('#m-date').value || todayISO(),
    });
    save();
    checkAchievements();
    closeModal();
    refreshAll();
    toast(txType === 'income' ? '📈' : '📉', txType === 'income' ? 'Receita registrada!' : 'Despesa registrada!');
  }

  // ---- Modal: nova meta ----
  let goalColorSel = GOAL_COLORS[0];
  function openGoalModal() {
    goalColorSel = GOAL_COLORS[0];
    openModal(`
      <div class="modal">
        <div class="modal-head"><h2>Nova meta financeira</h2><button class="icon-btn" id="m-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
        <div class="modal-body">
          <div class="field"><label>Nome da meta</label><input class="input" id="g-title" placeholder="Ex.: Notebook novo" autofocus /></div>
          <div class="field"><label>Quanto custa (objetivo)</label><div class="input-money"><span class="cur">R$</span><input class="input" id="g-target" inputmode="decimal" placeholder="0,00" /></div></div>
          <div class="field"><label>Já tenho guardado (opcional)</label><div class="input-money"><span class="cur">R$</span><input class="input" id="g-saved" inputmode="decimal" placeholder="0,00" /></div></div>
          <div class="field"><label>Prazo (opcional)</label><input class="input" id="g-deadline" type="date" /></div>
          <div class="field"><label>Cor</label><div class="color-row" id="g-colors">${GOAL_COLORS.map((c,i)=>`<span class="color-pick ${i===0?'sel':''}" data-color="${c}" style="background:${c}"></span>`).join('')}</div></div>
        </div>
        <div class="modal-foot">
          <button class="btn block" id="m-cancel">Cancelar</button>
          <button class="btn primary block" id="m-save">Criar meta</button>
        </div>
      </div>
    `);
    $$('#g-colors .color-pick').forEach(s => s.addEventListener('click', () => {
      goalColorSel = s.dataset.color;
      $$('#g-colors .color-pick').forEach(x => x.classList.toggle('sel', x === s));
    }));
    $('#m-close').addEventListener('click', closeModal);
    $('#m-cancel').addEventListener('click', closeModal);
    $('#m-save').addEventListener('click', () => {
      const title = $('#g-title').value.trim();
      const target = parseMoney($('#g-target').value);
      if (!title) { toast('⚠️', 'Dê um nome para a meta'); return; }
      if (target <= 0) { toast('⚠️', 'Informe o valor do objetivo'); return; }
      state.goals.push({
        id: uid(), title, target,
        saved: Math.min(parseMoney($('#g-saved').value), target),
        deadline: $('#g-deadline').value || '',
        color: goalColorSel,
      });
      save(); checkAchievements(); closeModal(); refreshAll();
      toast('🎯', 'Meta criada!');
    });
  }

  // ---- Modal: guardar dinheiro na meta ----
  function openContributeModal(goalId) {
    const g = state.goals.find(x => x.id === goalId);
    if (!g) return;
    const remaining = Math.max(0, g.target - g.saved);
    openModal(`
      <div class="modal">
        <div class="modal-head"><h2>Guardar em "${escapeHtml(g.title)}"</h2><button class="icon-btn" id="m-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
        <div class="modal-body">
          <div class="alert info"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg><span>Faltam <b>${brl(remaining)}</b> para concluir esta meta.</span></div>
          <div class="field"><label>Quanto deseja guardar agora?</label><div class="input-money"><span class="cur">R$</span><input class="input" id="c-amount" inputmode="decimal" placeholder="0,00" autofocus /></div></div>
        </div>
        <div class="modal-foot">
          <button class="btn block" id="m-cancel">Cancelar</button>
          <button class="btn primary block" id="m-save">Guardar</button>
        </div>
      </div>
    `);
    $('#m-close').addEventListener('click', closeModal);
    $('#m-cancel').addEventListener('click', closeModal);
    const doSave = () => {
      const v = parseMoney($('#c-amount').value);
      if (v <= 0) { toast('⚠️', 'Informe um valor válido'); return; }
      g.saved = Math.min(g.target, g.saved + v);
      save(); checkAchievements(); closeModal(); refreshAll();
      toast('🐷', g.saved >= g.target ? '🎉 Meta concluída!' : 'Valor guardado!');
    };
    $('#m-save').addEventListener('click', doSave);
    $('#c-amount').addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });
  }

  // ---- Modal: nova conta ----
  function openBillModal() {
    openModal(`
      <div class="modal">
        <div class="modal-head"><h2>Nova conta a pagar</h2><button class="icon-btn" id="m-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
        <div class="modal-body">
          <div class="field"><label>Nome da conta</label><input class="input" id="b-name" placeholder="Ex.: Internet, Aluguel..." autofocus /></div>
          <div class="field"><label>Valor</label><div class="input-money"><span class="cur">R$</span><input class="input" id="b-amount" inputmode="decimal" placeholder="0,00" /></div></div>
          <div class="field"><label>Data de vencimento</label><input class="input" id="b-due" type="date" value="${todayISO()}" /></div>
        </div>
        <div class="modal-foot">
          <button class="btn block" id="m-cancel">Cancelar</button>
          <button class="btn primary block" id="m-save">Cadastrar</button>
        </div>
      </div>
    `);
    $('#m-close').addEventListener('click', closeModal);
    $('#m-cancel').addEventListener('click', closeModal);
    $('#m-save').addEventListener('click', () => {
      const name = $('#b-name').value.trim();
      const amount = parseMoney($('#b-amount').value);
      if (!name) { toast('⚠️', 'Informe o nome da conta'); return; }
      if (amount <= 0) { toast('⚠️', 'Informe um valor válido'); return; }
      state.bills.push({ id: uid(), name, amount, dueDate: $('#b-due').value || todayISO(), paid: false });
      save(); closeModal(); refreshAll();
      toast('🧾', 'Conta cadastrada!');
    });
  }

  /* ============================================================
     CONQUISTAS
     ============================================================ */
  function unlock(id) {
    if (!state.achievements.includes(id)) {
      state.achievements.push(id);
      const a = ACHIEVEMENTS.find(x => x.id === id);
      if (a) setTimeout(() => toast(a.icon, 'Conquista: ' + a.title), 400);
    }
  }
  function checkAchievements() {
    if (state.transactions.length >= 1) unlock('first_tx');
    if (state.transactions.length >= 10) unlock('ten_tx');
    if (state.goals.length >= 1) unlock('first_goal');
    if (state.goals.some(g => g.target > 0 && g.saved >= g.target)) unlock('goal_done');
    const mtx = monthTxs(currentMonth());
    if (totalIncome(mtx) - totalExpense(mtx) > 0) unlock('positive');
    save();
  }

  /* ============================================================
     TOAST
     ============================================================ */
  function toast(icon, msg) {
    const root = $('#toast-root');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="t-ic" style="background:var(--accent-soft)">${icon}</span><span>${escapeHtml(msg)}</span>`;
    root.appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity 300ms, transform 300ms'; el.style.opacity = '0'; el.style.transform = 'translateY(10px)'; setTimeout(() => el.remove(), 300); }, 2600);
  }

  /* ============================================================
     TEMA
     ============================================================ */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const label = $('#theme-label');
    if (label) label.textContent = state.theme === 'dark' ? 'Modo claro' : 'Modo escuro';
  }

  /* ============================================================
     SIDEBAR MOBILE
     ============================================================ */
  function openSidebar() { $('#sidebar').classList.add('open'); $('#sidebar-backdrop').classList.add('show'); }
  function closeSidebar() { $('#sidebar').classList.remove('open'); $('#sidebar-backdrop').classList.remove('show'); }

  /* ============================================================
     INICIALIZAÇÃO / EVENTOS
     ============================================================ */
  function enterApp() {
    $('#user-name').textContent = state.user.name;
    $('#user-avatar').textContent = state.user.name.trim().charAt(0).toUpperCase() || '?';
    showScreen('screen-app');
    navigate('dashboard');
    updateBadges();
  }

  function bootIntro() {
    showScreen('screen-intro');
  }

  function init() {
    load();
    applyTheme();

    // ---- tela intro ----
    $('#intro-start').addEventListener('click', () => state.user ? enterApp() : showScreen('screen-consulta'));
    $('#intro-start-top').addEventListener('click', () => state.user ? enterApp() : showScreen('screen-consulta'));
    $('#intro-learn').addEventListener('click', () => $('#intro-features').scrollIntoView({ behavior: 'smooth' }));

    // ---- tela consulta ----
    $('#consulta-back').addEventListener('click', () => showScreen('screen-intro'));
    $('#consulta-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#c-nome').value.trim();
      const saldo = parseMoney($('#c-saldo').value);
      if (!name) { toast('⚠️', 'Digite seu nome'); return; }
      state.user = { name, initialBalance: saldo };
      save();
      enterApp();
      setTimeout(() => toast('👋', 'Bem-vindo(a), ' + name.split(' ')[0] + '!'), 300);
    });

    // ---- navegação app ----
    $$('.nav-item[data-view]').forEach(b => b.addEventListener('click', () => navigate(b.dataset.view)));
    $('#btn-new-tx').addEventListener('click', openTxModal);
    $('#fab-new').addEventListener('click', openTxModal);
    $('#menu-toggle').addEventListener('click', openSidebar);
    $('#sidebar-backdrop').addEventListener('click', closeSidebar);

    $('#btn-theme').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      save(); applyTheme();
    });

    $('#btn-reset').addEventListener('click', () => {
      openModal(`
        <div class="modal" style="max-width:400px">
          <div class="modal-head"><h2>Recomeçar do zero?</h2></div>
          <div class="modal-body"><p class="muted" style="font-size:14px;line-height:1.6">Isso vai apagar <b>todas</b> as suas movimentações, metas e contas deste navegador. Essa ação não pode ser desfeita.</p></div>
          <div class="modal-foot"><button class="btn block" id="m-cancel">Cancelar</button><button class="btn danger block" id="m-confirm">Sim, apagar tudo</button></div>
        </div>
      `);
      $('#m-cancel').addEventListener('click', closeModal);
      $('#m-confirm').addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEY);
        state = { user: null, transactions: [], goals: [], bills: [], achievements: [], theme: state.theme };
        closeModal();
        bootIntro();
        toast('🔄', 'Tudo apagado. Recomeçando!');
      });
    });

    // ---- decide tela inicial ----
    if (state.user) {
      // usuário já existe: vai direto ao painel, mas mostra intro só na 1ª vez
      enterApp();
    } else {
      bootIntro();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
