/* ============================================================
   VISION FINANCE — dados base (categorias, dicas, conquistas)
   Tudo estático, sem banco de dados.
   ============================================================ */

// Categorias de DESPESA (saída de dinheiro)
const EXPENSE_CATEGORIES = [
  { id: 'alimentacao', label: 'Alimentação', icon: '🍔', color: '#f97316' },
  { id: 'transporte',  label: 'Transporte',  icon: '🚌', color: '#3b82f6' },
  { id: 'moradia',     label: 'Moradia',     icon: '🏠', color: '#8b5cf6' },
  { id: 'educacao',    label: 'Educação',    icon: '📚', color: '#06b6d4' },
  { id: 'lazer',       label: 'Lazer',       icon: '🎮', color: '#ec4899' },
  { id: 'saude',       label: 'Saúde',       icon: '💊', color: '#ef4444' },
  { id: 'contas',      label: 'Contas',      icon: '🧾', color: '#eab308' },
  { id: 'compras',     label: 'Compras',     icon: '🛍️', color: '#14b8a6' },
  { id: 'outros_d',    label: 'Outros',      icon: '📦', color: '#64748b' },
];

// Categorias de RECEITA (entrada de dinheiro)
const INCOME_CATEGORIES = [
  { id: 'salario',   label: 'Salário',   icon: '💼', color: '#22c55e' },
  { id: 'bolsa',     label: 'Bolsa',     icon: '🎓', color: '#10b981' },
  { id: 'freelance', label: 'Freelance', icon: '💻', color: '#0ea5e9' },
  { id: 'mesada',    label: 'Mesada',    icon: '🎁', color: '#a855f7' },
  { id: 'outros_r',  label: 'Outros',    icon: '➕', color: '#64748b' },
];

// Acesso rápido a qualquer categoria pelo id
const ALL_CATEGORIES = {};
[...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].forEach((c) => { ALL_CATEGORIES[c.id] = c; });

// Cores para as metas financeiras
const GOAL_COLORS = ['#2563eb', '#8b5cf6', '#ec4899', '#f97316', '#10b981', '#06b6d4'];

// Dicas de educação financeira (voltadas ao estudante — base da pesquisa Design Thinking)
const FINANCE_TIPS = [
  {
    icon: '🎯',
    title: 'Regra 50 / 30 / 20',
    text: 'Divida sua renda: 50% para necessidades (moradia, comida, transporte), 30% para desejos (lazer) e 20% para guardar ou investir. Use a calculadora abaixo!',
  },
  {
    icon: '📝',
    title: 'Anote tudo, sempre',
    text: 'O primeiro passo para controlar o dinheiro é saber para onde ele vai. Registre cada gasto, por menor que pareça. Pequenos cafés viram um grande valor no fim do mês.',
  },
  {
    icon: '🐷',
    title: 'Pague-se primeiro',
    text: 'Assim que receber, separe uma parte para a sua reserva ANTES de gastar. Guardar o que sobra raramente funciona — guarde primeiro, gaste o resto.',
  },
  {
    icon: '🛟',
    title: 'Reserva de emergência',
    text: 'Tente juntar o equivalente a 3 a 6 meses dos seus gastos essenciais. Ela protege você de imprevistos sem precisar se endividar.',
  },
  {
    icon: '💳',
    title: 'Cuidado com o crédito',
    text: 'O cartão de crédito não é uma extensão do salário. Gaste apenas o que consegue pagar à vista. O rotativo do cartão tem uma das maiores taxas de juros do país.',
  },
  {
    icon: '🎓',
    title: 'Aproveite ser estudante',
    text: 'Use a carteirinha! Meia-entrada, descontos em transporte, softwares e cursos gratuitos. Economizar também é gastar menos no que você já ia consumir.',
  },
];

// Conquistas (gamificação leve para engajar o usuário)
const ACHIEVEMENTS = [
  { id: 'first_tx',   icon: '🚀', title: 'Primeiro passo',     desc: 'Registrou a primeira movimentação.' },
  { id: 'ten_tx',     icon: '📊', title: 'No controle',         desc: 'Registrou 10 movimentações.' },
  { id: 'first_goal', icon: '🎯', title: 'Sonhador',            desc: 'Criou a primeira meta financeira.' },
  { id: 'goal_done',  icon: '🏆', title: 'Meta batida',         desc: 'Concluiu uma meta financeira.' },
  { id: 'positive',   icon: '💚', title: 'No azul',             desc: 'Terminou o mês com saldo positivo.' },
];
