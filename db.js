require("dotenv").config();
const { Sequelize, DataTypes: T } = require("sequelize");
const pg = require("pg");
const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: "postgres",
  logging: false,
});
const opt = { freezeTableName: true, timestamps: true };

const Usuario = sequelize.define(
  "cm_usuarios",
  {
    nome: T.STRING,
    email: { type: T.STRING, unique: true, allowNull: false },
    senha_hash: T.STRING,
    codigo: { type: T.STRING, defaultValue: "ALU" },
    status: { type: T.STRING, defaultValue: "inativo" }, // inativo|ativo|convidado|bloqueado
    status_antes: T.STRING,
    ref: T.INTEGER,
    atribuido_por: T.INTEGER, 
    area: T.STRING,
    local: T.STRING,
    telefone: T.STRING,
    perfil: { type: T.JSONB, defaultValue: {} },
    origem_campanha: T.INTEGER,
    mkt_id: T.INTEGER,
    motivo_bloqueio: T.TEXT,
    token_hash: T.STRING,
    token_exp: T.DATE,
    token_tipo: T.STRING,
  },
  opt,
);

const Curso = sequelize.define(
  "cm_cursos",
  {
    nome: T.STRING,
    descricao: T.TEXT,
    imagem: T.TEXT,
    carga_horaria: T.INTEGER,
    area: T.STRING,
    coo_id: T.INTEGER,
    fin_id: T.INTEGER,
    preco: T.DECIMAL(12, 2),
    preco_certificado: T.DECIMAL(12, 2),
    preco_inscricao: T.DECIMAL(12, 2),
    prestacoes: { type: T.INTEGER, defaultValue: 1 },
    status: { type: T.STRING, defaultValue: "rascunho" }, // rascunho|ativo
  },
  opt,
);

const Turma = sequelize.define(
  "cm_turmas",
  {
    nome: T.STRING,
    curso_id: T.INTEGER,
    coo_id: T.INTEGER,
    for_id: T.INTEGER,
    max_participantes: T.INTEGER,
    regras: T.TEXT,
    status: { type: T.STRING, defaultValue: "ativa" },
    mensagens: { type: T.JSONB, defaultValue: [] },
    aulas: { type: T.JSONB, defaultValue: [] },
    materiais: { type: T.JSONB, defaultValue: [] },
    exercicios: { type: T.JSONB, defaultValue: [] },
    exames: { type: T.JSONB, defaultValue: [] },
    avaliacoes: { type: T.JSONB, defaultValue: [] },
    trabalhos: { type: T.JSONB, defaultValue: [] },
  },
  opt,
);

const Inscricao = sequelize.define(
  "cm_inscricao",
  {
    aluno_id: T.INTEGER,
    curso_id: T.INTEGER,
    turma_id: T.INTEGER,
    preco: T.DECIMAL(12, 2),
    preco_certificado: T.DECIMAL(12, 2),
    preco_inscricao: T.DECIMAL(12, 2),
    n_prestacoes: T.INTEGER,
    pagamentos: { type: T.JSONB, defaultValue: [] }, // [{n_prestacao,status,comprovativo,data_pagamento,validado_por_fin}]
    desempenho: { type: T.JSONB, defaultValue: {} },
    notas: { type: T.JSONB, defaultValue: [] },
    certificado: { type: T.JSONB, defaultValue: {} },
    pausado: { type: T.BOOLEAN, defaultValue: false },
  },
  opt,
);

const Carteira = sequelize.define(
  "cm_carteiras",
  {
    banco: T.STRING,
    numero: T.STRING,
    titular: T.STRING,
    status: { type: T.STRING, defaultValue: "pendente" },
    criador_id: T.INTEGER,
    saldo_total: { type: T.DECIMAL(14, 2), defaultValue: 0 },
    saldo_pendente: { type: T.DECIMAL(14, 2), defaultValue: 0 },
  },
  opt,
);

const Auditoria = sequelize.define(
  "cm_auditoria",
  { user_id: T.INTEGER, acao: T.STRING, detalhe: T.TEXT },
  opt,
);

const Produto = sequelize.define(
  "cm_produtos",
  {
    nome: T.STRING,
    descricao: T.TEXT,
    imagem: T.TEXT,
    preco: T.DECIMAL(12, 2),
    tipo: { type: T.STRING, defaultValue: "digital" },
    link_digital: T.TEXT,
    stock: T.INTEGER,
    ativo: { type: T.BOOLEAN, defaultValue: true },
    criador_id: T.INTEGER,
  },
  opt,
);
const Pedido = sequelize.define(
  "cm_pedidos",
  {
    aluno_id: T.INTEGER,
    itens: { type: T.JSONB, defaultValue: [] },
    total: T.DECIMAL(12, 2),
    cupom: T.STRING,
    desconto: T.DECIMAL(12, 2),
    status: { type: T.STRING, defaultValue: "PENDENTE" },
    comprovativo: T.TEXT,
    carteira_id: T.INTEGER,
    validado_por: T.INTEGER,
  },
  opt,
);
const Cupom = sequelize.define(
  "cm_cupons",
  {
    codigo: { type: T.STRING, unique: true },
    percentagem: T.INTEGER,
    ativo: { type: T.BOOLEAN, defaultValue: true },
  },
  opt,
);
const Campanha = sequelize.define(
  "cm_campanhas",
  {
    nome: T.STRING,
    canal: T.STRING,
    codigo_ref: { type: T.STRING, unique: true },
    responsavel_id: T.INTEGER,
    ativa: { type: T.BOOLEAN, defaultValue: true },
  },
  opt,
);
const Lead = sequelize.define(
  "cm_leads",
  {
    nome: T.STRING,
    contacto: T.STRING,
    curso_id: T.INTEGER,
    campanha_id: T.INTEGER,
    mkt_id: T.INTEGER,
    estado: { type: T.STRING, defaultValue: "NOVO" },
    nota: T.TEXT,
    aluno_id: T.INTEGER,
  },
  opt,
);
const Ticket = sequelize.define(
  "cm_tickets",
  {
    user_id: T.INTEGER,
    assunto: T.STRING,
    mensagem: T.TEXT,
    status: { type: T.STRING, defaultValue: "aberto" },
    resposta: T.TEXT,
    resp_id: T.INTEGER,
  },
  opt,
);

const Config = sequelize.define(
  "cm_config",
  {
    chave: { type: T.STRING, primaryKey: true },
    rascunho: { type: T.JSONB, defaultValue: {} },
    publicado: { type: T.JSONB, defaultValue: {} },
    responsavel_id: T.INTEGER, 
    atualizado_por: T.INTEGER,
    publicado_por: T.INTEGER,
    publicado_em: T.DATE,
  },
  opt,
);

async function iniciar() {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  console.log("Base de dados pronta");
}
module.exports = {
  sequelize,
  Usuario,
  Curso,
  Turma,
  Inscricao,
  Carteira,
  Auditoria,
  Produto,
  Pedido,
  Cupom,
  Campanha,
  Lead,
  Ticket,
  Config,
  iniciar,
};
