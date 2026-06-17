# 👁️ Vision Finance

**Gerenciador financeiro simples e visual para estudantes.**
Protótipo desenvolvido a partir da pesquisa de **Design Thinking** da disciplina (UniJorge),
focado nas duas necessidades mais apontadas pelos estudantes: **controle de gastos** e **planejamento de metas financeiras**.

Feito com **HTML, CSS e JavaScript puro** — sem banco de dados, sem frameworks, sem complexidade.
Os dados ficam salvos apenas no navegador do usuário (`localStorage`).

---

## ✨ Funcionalidades

| Recurso | Descrição |
|---|---|
| 🏠 **Tela de apresentação** | Landing da Vision Finance, apresentando a proposta (como no protótipo do PDF). |
| 📝 **Consulta inicial** | O usuário informa nome e saldo atual para montar o painel personalizado. |
| 📊 **Visão geral** | Saldo total, receitas/despesas do mês, taxa de economia e resumos. |
| 💸 **Controle de gastos** | Cadastro de receitas e despesas por categoria, com filtros e exclusão. |
| 🎯 **Metas financeiras** | Criação de objetivos com barra/anel de progresso e função "guardar". |
| 🧾 **Contas a pagar** | Cadastro de contas com vencimento e **alertas** de contas vencidas/próximas. |
| 📈 **Relatórios** | Gráfico de receitas x despesas (6 meses) e gráfico de gastos por categoria. |
| 📚 **Educação financeira** | Dicas práticas + calculadora **50/30/20** + conquistas (gamificação). |
| 🌗 **Tema claro/escuro** | Alternância de tema, responsivo para celular. |

---

## 🚀 Como executar

Não precisa instalar nada. Basta abrir o arquivo:

```
index.html
```

Ou, para rodar com um servidor local (recomendado):

```bash
# Python
python3 -m http.server 8000
# depois acesse http://localhost:8000
```

---

## 📁 Estrutura

```
Designer-thiking/
├── index.html        # Telas: apresentação, consulta e painel
├── css/
│   └── styles.css    # Design system completo (tema azul Vision Finance)
└── js/
    ├── data.js       # Categorias, dicas e conquistas
    └── app.js        # Lógica, navegação, gráficos e persistência
```

---

## 🎨 Sobre o projeto

Este é um **protótipo acadêmico** para apresentação. O design e as funcionalidades foram
inspirados nas boas práticas de gerenciadores financeiros modernos, mantendo a simplicidade
exigida pelo trabalho. Todos os gráficos são desenhados com SVG/CSS puro, sem bibliotecas externas.
