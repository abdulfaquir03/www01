require("dotenv").config();
const express = require("express"),
  helmet = require("helmet"),
  rate = require("express-rate-limit");
const cookie = require("cookie-parser"),
  jwt = require("jsonwebtoken"),
  bcrypt = require("bcryptjs"),
  crypto = require("crypto");
const path = require("path");

const {
  sequelize,
  Usuario,
  Curso,
  Turma,
  Inscricao,
  Carteira,
  Produto,
  Pedido,
  Campanha,
  Lead,
  Ticket,
  Auditoria,
  Config,
  iniciar,
} = require("./db");
const SECRET = process.env.JWT_SECRET || "dev-secret-mude";
const MAIL_API =
  "https://script.google.com/macros/s/AKfycbw1L3RKYZg-m6o4jH_OMduJlfIMybbAa2hDLF3Qc0Xe-tPd5FItiwiBpLYu9LRTDFHnDg/exec";
const app = express();
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(cookie());
app.use("/api", rate({ windowMs: 60000, max: 120 }));
const authLimit = rate({
  windowMs: 15 * 60000,
  max: 20,
  message: { erro: "Muitas tentativas. Tente mais tarde." },
});
app.use(
  "/remixicon",
  express.static(path.join(__dirname, "node_modules", "remixicon", "fonts")),
);
app.use(express.static(path.join(__dirname, "public")));

const wrap = (f) => (req, res) =>
  f(req, res).catch((e) => {
    console.error("[ERRO]", e);
    res.status(500).json({ erro: "Erro interno do servidor" });
  });
const emailOk = (e) =>
  typeof e === "string" &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) &&
  e.length < 150;
const senhaOk = (s) =>
  typeof s === "string" && s.length >= 8 && /[A-Za-z]/.test(s) && /\d/.test(s);
const hash = (t) => crypto.createHash("sha256").update(t).digest("hex");
const base = (req) => `${req.protocol}://${req.get("host")}`;
const log = (u, acao, d) =>
  Auditoria.create({ user_id: u, acao, detalhe: d }).catch(() => {});
async function enviar(email, title, message) {
  try {
    await fetch(MAIL_API, {
      method: "POST",
      body: JSON.stringify({
        email: [email],
        title,
        message,
        senderId: "lojium.shop",
      }),
    });
  } catch (e) {
    console.error("[EMAIL]", e.message);
  }
}
const publico = (u) => ({
  id: u.id,
  nome: u.nome,
  email: u.email,
  codigo: u.codigo,
  status: u.status,
  area: u.area,
  local: u.local,
  ref: u.ref,
});
function guard(...roles) {
  return async (req, res, next) => {
    try {
      const d = jwt.verify(req.cookies.tk, SECRET);
      const u = await Usuario.findByPk(d.id);
      if (!u || u.status === "bloqueado")
        return res.status(401).json({ erro: "Sessão inválida" });
      if (roles.length && !roles.includes(u.codigo))
        return res.status(403).json({ erro: "Sem permissão" });
      req.user = u;
      next();
    } catch {
      res.status(401).json({ erro: "Não autenticado" });
    }
  };
}
const sessao = (res, u) =>
  res.cookie("tk", jwt.sign({ id: u.id }, SECRET, { expiresIn: "7d" }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 864e5,
  });

// ---- Autenticação
app.post(
  "/api/register",
  authLimit,
  wrap(async (req, res) => {
    const { nome, email, senha } = req.body || {};
    if (!nome || nome.trim().length < 3)
      return res.status(400).json({ erro: "Nome inválido" });
    if (!emailOk(email))
      return res.status(400).json({ erro: "Email inválido" });
    if (!senhaOk(senha))
      return res
        .status(400)
        .json({ erro: "Senha: mínimo 8 caracteres com letras e números" });
    if (await Usuario.findOne({ where: { email: email.toLowerCase() } }))
      return res.status(409).json({ erro: "Email já registado" });
    const primeiro = (await Usuario.count()) === 0;
    const u = await Usuario.create({
      nome: nome.trim(),
      email: email.toLowerCase(),
      senha_hash: await bcrypt.hash(senha, 10),
      codigo: primeiro ? "SUPERADMIN" : "ALU",
      status: primeiro ? "ativo" : "inativo",
    });
    await require("./routes3")
      .registarOrigem(u, req.body.ref)
      .catch((e) => console.error("[ref]", e.message));
    await log(u.id, "registo", u.codigo);
    sessao(res, u);
    res.json({ user: publico(u) });
  }),
);
app.post(
  "/api/login",
  authLimit,
  wrap(async (req, res) => {
    const { email, senha } = req.body || {};
    const u =
      emailOk(email) &&
      (await Usuario.findOne({ where: { email: email.toLowerCase() } }));
    if (
      !u ||
      !u.senha_hash ||
      !(await bcrypt.compare(String(senha || ""), u.senha_hash))
    )
      return res.status(401).json({ erro: "Email ou senha incorretos" });
    if (u.status === "bloqueado")
      return res
        .status(403)
        .json({ erro: "Conta bloqueada: " + (u.motivo_bloqueio || "") });
    sessao(res, u);
    res.json({ user: publico(u) });
  }),
);
app.post("/api/logout", (req, res) => {
  res.clearCookie("tk");
  res.json({ ok: true });
});
app.get("/api/me", guard(), (req, res) =>
  res.json({ user: publico(req.user) }),
);

async function gerarToken(u, tipo) {
  const t = crypto.randomBytes(32).toString("hex");
  await u.update({
    token_hash: hash(t),
    token_exp: new Date(Date.now() + 864e5),
    token_tipo: tipo,
  });
  return t;
}
app.post(
  "/api/forgot",
  authLimit,
  wrap(async (req, res) => {
    const { email } = req.body || {};
    if (!emailOk(email))
      return res.status(400).json({ erro: "Email inválido" });
    const u = await Usuario.findOne({ where: { email: email.toLowerCase() } });
    if (u && u.status !== "bloqueado") {
      const t = await gerarToken(u, "reset");
      await enviar(
        u.email,
        "Recuperação de senha",
        `Olá ${u.nome}, clique para definir a nova senha (válido 24h): ${base(req)}/auth.html?token=${t}`,
      );
    }
    res.json({ ok: true, msg: "Se o email existir, enviámos um link." });
  }),
);
app.get(
  "/api/token/:t",
  wrap(async (req, res) => {
    const u = await Usuario.findOne({
      where: { token_hash: hash(req.params.t) },
    });
    if (!u || u.token_exp < new Date())
      return res.status(400).json({ erro: "Link inválido ou expirado" });
    let ctx = null;
    if (u.token_tipo === "convite") {
      const adm = u.atribuido_por && (await Usuario.findByPk(u.atribuido_por));
      const coo = u.ref && (await Usuario.findByPk(u.ref));
      ctx = {
        cargo: u.codigo,
        por: adm
          ? adm.codigo === "SUPERADMIN"
            ? "Direção Geral"
            : adm.nome
          : null,
        coordenacao: coo ? coo.nome : null,
      };
    }
    res.json({ email: u.email, nome: u.nome, tipo: u.token_tipo, ctx });
  }),
);
app.post(
  "/api/reset",
  authLimit,
  wrap(async (req, res) => {
    const { token, senha } = req.body || {};
    if (!senhaOk(senha))
      return res
        .status(400)
        .json({ erro: "Senha: mínimo 8 caracteres com letras e números" });
    const u = await Usuario.findOne({
      where: { token_hash: hash(String(token || "")) },
    });
    if (!u || u.token_exp < new Date())
      return res.status(400).json({ erro: "Link inválido ou expirado" });
    await u.update({
      senha_hash: await bcrypt.hash(senha, 10),
      token_hash: null,
      token_exp: null,
      status: u.status === "convidado" ? "ativo" : u.status,
    });
    await log(u.id, "senha_definida", u.token_tipo);
    res.json({ ok: true });
  }),
);

// ---- Recrutamento
const CARGOS = ["COO", "FIN", "FOR", "SEC", "MKT"];
app.post(
  "/api/recrutar",
  guard("SUPERADMIN", "COO"),
  wrap(async (req, res) => {
    let { nome, email, codigo, local, area, telefone, coo_id } = req.body || {};
    if (!nome || !emailOk(email))
      return res
        .status(400)
        .json({ erro: "Nome e email válidos são obrigatórios" });
    if (req.user.codigo === "COO") {
      codigo = "FOR";
      coo_id = req.user.id;
    }
    if (!CARGOS.includes(codigo))
      return res.status(400).json({ erro: "Cargo inválido" });
    if (codigo === "FOR") {
      const coo = await Usuario.findOne({
        where: { id: coo_id || 0, codigo: "COO" },
      });
      if (!coo)
        return res
          .status(400)
          .json({ erro: "Escolha a coordenação (COO) do formador" });
    } else coo_id = null;
    if (await Usuario.findOne({ where: { email: email.toLowerCase() } }))
      return res.status(409).json({ erro: "Email já registado" });
    const u = await Usuario.create({
      nome,
      email: email.toLowerCase(),
      codigo,
      status: "convidado",
      local,
      area,
      telefone,
      ref: coo_id,
      atribuido_por: req.user.id,
    });
    const t = await gerarToken(u, "convite");
    const por =
      req.user.codigo === "SUPERADMIN"
        ? "Direção Geral (superadmin)"
        : req.user.nome;
    const coo = coo_id ? await Usuario.findByPk(coo_id) : null;
    await enviar(
      u.email,
      "Convite CM CETROPROHC",
      `Olá ${u.nome}, foi recrutado por ${por} para fazer parte da CM CETROPROHC com o cargo de ${codigo}.` +
        (coo ? ` Vai trabalhar na coordenação de ${coo.nome}.` : "") +
        ` Clique para definir a senha (válido 24h): ${base(req)}/auth.html?token=${t}`,
    );
    await log(req.user.id, "recrutar", `${u.email} ${codigo}`);
    res.json({ ok: true, user: publico(u) });
  }),
);

async function gerir(me, u) {
  if (!u || u.id === me.id || u.codigo === "SUPERADMIN") return false;
  if (me.codigo === "SUPERADMIN") return true;
  if (me.codigo === "COO") {
    if (u.codigo === "FOR") return u.ref === me.id;
    if (u.codigo === "ALU") {
      const ids = (
        await Curso.findAll({ where: { coo_id: me.id }, attributes: ["id"] })
      ).map((c) => c.id);
      return !!(
        ids.length &&
        (await Inscricao.findOne({ where: { aluno_id: u.id, curso_id: ids } }))
      );
    }
  }
  return false;
}


const LIGACOES = [
  [Curso, "coo_id"],
  [Curso, "fin_id"],
  [Turma, "coo_id"],
  [Turma, "for_id"],
  [Carteira, "criador_id"],
  [Produto, "criador_id"],
  [Pedido, "validado_por"],
  [Campanha, "responsavel_id"],
  [Lead, "mkt_id"],
  [Ticket, "user_id"],
  [Ticket, "resp_id"],
  [Usuario, "ref"],
  [Usuario, "atribuido_por"],
  [Usuario, "mkt_id"],
  [Config, "responsavel_id"],
  [Config, "atualizado_por"],
  [Config, "publicado_por"],
];
async function transferirParaAdmin(u, adminId) {
  const r = {};
  await sequelize.transaction(async (t) => {
    for (const [Model, campo] of LIGACOES) {
      const [n] = await Model.update(
        { [campo]: adminId },
        { where: { [campo]: u.id }, transaction: t },
      );
      if (n) r[Model.name.replace(/^cm_/, "") + "." + campo] = n;
    }
    await u.destroy({ transaction: t });
  });
  return r;
}
const nao = (res, c, m) => res.status(c).json({ erro: m });

app.get(
  "/api/usuarios",
  guard("SUPERADMIN", "COO", "SEC"),
  wrap(async (req, res) => {
    const where = {};
    if (req.user.codigo === "COO") where.ref = req.user.id;
    if (req.user.codigo === "SEC") where.codigo = "ALU";
    if (req.query.codigo) where.codigo = req.query.codigo;
    res.json(
      (
        await Usuario.findAll({ where, order: [["id", "DESC"]], limit: 500 })
      ).map((u) => ({ ...publico(u), perfil: u.perfil })),
    );
  }),
);

app.get(
  "/api/usuarios/:id",
  guard("SUPERADMIN", "COO", "SEC"),
  wrap(async (req, res) => {
    const u = await Usuario.findByPk(req.params.id);
    if (!u) return nao(res, 404, "Utilizador não encontrado");
    const me = req.user,
      pode = await gerir(me, u);
    if (
      !(
        me.codigo === "SUPERADMIN" ||
        pode ||
        (me.codigo === "SEC" && u.codigo === "ALU")
      )
    )
      return nao(res, 403, "Sem permissão para ver estes dados");
    const [coo, por] = await Promise.all([
      u.ref ? Usuario.findByPk(u.ref) : null,
      u.atribuido_por ? Usuario.findByPk(u.atribuido_por) : null,
    ]);
    res.json({
      ...publico(u),
      telefone: u.telefone,
      perfil: u.perfil || {},
      motivo_bloqueio: u.motivo_bloqueio,
      criado: u.createdAt,
      coordenacao: coo ? coo.nome : null,
      convidado_por: por
        ? por.codigo === "SUPERADMIN"
          ? "Direção Geral"
          : por.nome
        : null,
      pode: {
        gerir: pode,
        excluir: pode && (u.codigo !== "ALU" || me.codigo === "SUPERADMIN"),
      },
    });
  }),
);
app.post(
  "/api/usuarios/:id/aprovar",
  guard("SUPERADMIN", "SEC"),
  wrap(async (req, res) => {
    const u = await Usuario.findOne({
      where: { id: req.params.id, codigo: "ALU" },
    });
    if (!u) return res.status(404).json({ erro: "Aluno não encontrado" });
    await u.update({ status: "ativo" });
    await log(req.user.id, "aprovar", u.email);
    res.json({ ok: true });
  }),
);

app.post(
  "/api/usuarios/:id/bloquear",
  guard("SUPERADMIN", "COO"),
  wrap(async (req, res) => {
    const { motivo } = req.body || {};
    if (!motivo || motivo.trim().length < 3)
      return nao(res, 400, "Indique o motivo do bloqueio");
    const u = await Usuario.findByPk(req.params.id);
    if (!u) return nao(res, 404, "Utilizador não encontrado");
    if (u.codigo === "SUPERADMIN" || u.id === req.user.id)
      return nao(res, 400, "Esta conta não pode ser bloqueada");
    if (!(await gerir(req.user, u)))
      return nao(
        res,
        403,
        req.user.codigo === "COO"
          ? "Só pode bloquear os seus formadores e os alunos dos seus cursos"
          : "Sem permissão",
      );
    if (u.status === "bloqueado")
      return nao(res, 400, "Este utilizador já está bloqueado");
    await u.update({
      status: "bloqueado",
      motivo_bloqueio: motivo.trim(),
      status_antes: u.status,
    });
    await enviar(
      u.email,
      "Conta bloqueada",
      `Olá ${u.nome}, a sua conta foi bloqueada. Motivo: ${motivo.trim()}`,
    );
    await log(req.user.id, "bloquear", u.email);
    res.json({ ok: true });
  }),
);
app.post(
  "/api/usuarios/:id/desbloquear",
  guard("SUPERADMIN", "COO"),
  wrap(async (req, res) => {
    const u = await Usuario.findByPk(req.params.id);
    if (!u) return nao(res, 404, "Utilizador não encontrado");
    if (!(await gerir(req.user, u))) return nao(res, 403, "Sem permissão");
    if (u.status !== "bloqueado")
      return nao(res, 400, "Este utilizador não está bloqueado");
    const antes =
      u.status_antes && u.status_antes !== "bloqueado"
        ? u.status_antes
        : u.codigo === "ALU"
          ? "inativo"
          : u.senha_hash
            ? "ativo"
            : "convidado";
    await u.update({
      status: antes,
      motivo_bloqueio: null,
      status_antes: null,
    });
    await enviar(
      u.email,
      "Conta reativada",
      `Olá ${u.nome}, a sua conta foi reativada. Já pode entrar: ${base(req)}/auth.html`,
    );
    await log(req.user.id, "desbloquear", u.email);
    res.json({ ok: true, status: antes });
  }),
);
app.post(
  "/api/usuarios/:id/reenviar-convite",
  guard("SUPERADMIN", "COO"),
  wrap(async (req, res) => {
    const u = await Usuario.findByPk(req.params.id);
    if (!u) return nao(res, 404, "Utilizador não encontrado");
    if (!(await gerir(req.user, u))) return nao(res, 403, "Sem permissão");
    if (u.status !== "convidado")
      return nao(res, 400, "Este utilizador já ativou a conta");
    const t = await gerarToken(u, "convite");
    await enviar(
      u.email,
      "Convite CM CETROPROHC",
      `Olá ${u.nome}, este é o seu convite para a CM CETROPROHC com o cargo de ${u.codigo}. Clique para definir a senha (válido 24h): ${base(req)}/auth.html?token=${t}`,
    );
    await log(req.user.id, "reenviar_convite", u.email);
    res.json({ ok: true });
  }),
);
app.delete(
  "/api/usuarios/:id",
  guard("SUPERADMIN", "COO"),
  wrap(async (req, res) => {
    const u = await Usuario.findByPk(req.params.id);
    if (!u) return nao(res, 404, "Utilizador não encontrado");
    if (u.codigo === "SUPERADMIN" || u.id === req.user.id)
      return nao(res, 400, "Esta conta não pode ser excluída");
    if (!(await gerir(req.user, u)))
      return nao(
        res,
        403,
        req.user.codigo === "COO"
          ? "Só pode excluir os seus formadores"
          : "Sem permissão",
      );
    if (u.codigo === "ALU") {
      if (req.user.codigo !== "SUPERADMIN")
        return nao(res, 403, "Só a Direção Geral pode excluir alunos");
      await log(req.user.id, "excluir", u.email);
      await u.destroy();
      return res.json({ ok: true, transferidos: 0 });
    }
    const adm =
      req.user.codigo === "SUPERADMIN"
        ? req.user
        : await Usuario.findOne({
            where: { codigo: "SUPERADMIN" },
            order: [["id", "ASC"]],
          });
    if (!adm) return nao(res, 500, "Direção Geral não encontrada");
    const detalhe = await transferirParaAdmin(u, adm.id),
      total = Object.values(detalhe).reduce((a, b) => a + b, 0);
    await log(
      req.user.id,
      "excluir_funcionario",
      `${u.email} (${u.codigo}) · ${total} registo(s) passaram para ${adm.email}`,
    );
    res.json({ ok: true, transferidos: total, detalhe });
  }),
);

// ---- Cursos
app.get(
  "/api/cursos",
  wrap(async (req, res) =>
    res.json(
      await Curso.findAll({
        where: { status: "ativo" },
        order: [["id", "DESC"]],
        limit: 50,
      }),
    ),
  ),
);
app.get(
  "/api/cursos/todos",
  guard("SUPERADMIN", "COO", "FIN"),
  wrap(async (req, res) => {
    const where = req.user.codigo === "COO" ? { coo_id: req.user.id } : {};
    res.json(await Curso.findAll({ where, order: [["id", "DESC"]] }));
  }),
);
app.post(
  "/api/cursos",
  guard("SUPERADMIN", "COO"),
  wrap(async (req, res) => {
    const { nome, descricao, imagem, carga_horaria, area } = req.body || {};
    if (!nome || !descricao)
      return res
        .status(400)
        .json({ erro: "Nome e descrição são obrigatórios" });
    const c = await Curso.create({
      nome,
      descricao,
      imagem,
      carga_horaria: parseInt(carga_horaria) || null,
      area,
      coo_id: req.user.id,
    });
    await log(req.user.id, "curso_criar", nome);
    res.json(c);
  }),
);
app.put(
  "/api/cursos/:id",
  guard("SUPERADMIN", "COO"),
  wrap(async (req, res) => {
    const c = await Curso.findByPk(req.params.id);
    if (!c) return res.status(404).json({ erro: "Curso não encontrado" });
    if (req.user.codigo === "COO" && c.coo_id !== req.user.id)
      return res.status(403).json({ erro: "Só pode editar os seus cursos" });
    const { nome, descricao, imagem, carga_horaria, area } = req.body || {};
    if (
      !nome ||
      !String(nome).trim() ||
      !descricao ||
      !String(descricao).trim()
    )
      return res
        .status(400)
        .json({ erro: "Nome e descrição são obrigatórios" });
    const horas = parseInt(carga_horaria);
    await c.update({
      nome: String(nome).trim().slice(0, 150),
      descricao: String(descricao).trim(),
      area:
        String(area || "")
          .trim()
          .slice(0, 80) || null,
      carga_horaria: horas > 0 ? horas : null,
      imagem: /^https?:\/\/\S+$/i.test(imagem || "") ? imagem : c.imagem,
    });
    await log(req.user.id, "curso_editar", c.nome);
    res.json(c);
  }),
);
app.put(
  "/api/cursos/:id/preco",
  guard("SUPERADMIN", "FIN"),
  wrap(async (req, res) => {
    const c = await Curso.findByPk(req.params.id);
    if (!c) return res.status(404).json({ erro: "Curso não encontrado" });
    const n = (v) => Math.max(0, Number(v) || 0);
    const { preco, preco_certificado, preco_inscricao, prestacoes } =
      req.body || {};
    await c.update({
      preco: n(preco),
      preco_certificado: n(preco_certificado),
      preco_inscricao: n(preco_inscricao),
      prestacoes: Math.max(1, parseInt(prestacoes) || 1),
      fin_id: req.user.id,
      status: "ativo",
    });
    await log(req.user.id, "preco", c.nome);
    res.json(c);
  }),
);
app.get(
  "/api/coordenadores",
  guard("SUPERADMIN"),
  wrap(async (req, res) =>
    res.json(
      (await Usuario.findAll({ where: { codigo: "COO" } })).map(publico),
    ),
  ),
);


const cap = (v, n) =>
  String(v ?? "")
    .trim()
    .slice(0, n);
const YT =
  /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*?&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/;
const ytId = (v) => {
  v = String(v || "").trim();
  const m = v.match(YT);
  return m ? m[1] : /^[\w-]{11}$/.test(v) ? v : "";
};
const REL =
  /^[\w./%-]+\.(?:jpe?g|png|webp|svg|gif|html?)(?:[?#][\w=&%./-]*)?$/i;
const urlOk = (v) => {
  v = String(v).trim();
  return /^(?:https?:\/\/\S+|mailto:\S+|tel:\S+|#\S*|\/(?!\/)\S*)$/i.test(v) ||
    REL.test(v)
    ? v
    : "";
};

const SITE_DEF = {
  aviso: {
    ativo: false,
    texto: "",
    linkTexto: "Saiba mais",
    link: "",
    cor: "#f5b800",
    fechavel: true,
  },
  marca: { nome: "CM CETROPROHC", logo: "logo.jpg" },
  seo: {
    titulo: "CM CETROPROHC · Centro de formação profissional",
    descricao:
      "Cursos online com certificado, pagamento por prestações e turmas virtuais. Formação prática para o mercado de trabalho.",
  },
  hero: {
    titulo: "Consultoria muapassa e Centro de transformação profissional.",
    subtitulo:
      "Acesse capacitações técnicas de alto nível, com foco em habilidades práticas e exigidas pelo mercado de trabalho.",
    imagem:
      "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1400&q=80",
    botaoTexto: "Acessar a plataforma",
    botaoLink: "auth.html",
    botao2Texto: "Ver cursos",
    botao2Link: "#cursos",
  },
  numeros: {
    ativo: true,
    itens: [
      {
        valor: "100%",
        rotulo: "Certificados com validação online",
        icone: "award-line",
      },
      { valor: "24/7", rotulo: "Acesso à plataforma", icone: "time-line" },
      {
        valor: "Online",
        rotulo: "Turmas virtuais com formador",
        icone: "computer-line",
      },
      { valor: "Niassa", rotulo: "Sede em Lichinga", icone: "map-pin-line" },
    ],
  },
  inscrever: {
    ativo: true,
    titulo: "Como se inscrever?",
    video: "",
    passos: [
      {
        titulo: "Crie a sua conta",
        texto: "Registe-se na plataforma com o seu email.",
      },
      {
        titulo: "Complete o perfil",
        texto: "Envie os seus dados e aguarde a aprovação da secretaria.",
      },
      {
        titulo: "Escolha o curso",
        texto: "Inscreva-se, pague por prestações e envie o comprovativo.",
      },
      {
        titulo: "Estude e certifique-se",
        texto:
          "Aceda à sala virtual e receba o certificado com QR de validação.",
      },
    ],
    titulo2: "Porquê se inscrever na CM CETROPROHC",
    texto:
      "Os formandos da CM CETROPROHC conquistam melhores oportunidades de emprego e autoemprego através de uma formação prática, certificada e ajustada às exigências do mercado de trabalho.",
    botaoTexto: "Fale connosco",
    botaoLink: "https://wa.me/258860421128",
  },
  vantagens: {
    ativo: true,
    itens: [
      {
        icone: "time-line",
        titulo: "Estude ao seu ritmo",
        texto:
          "Tenha liberdade e faça os seus horários! Estude quando e onde quiser, quantas vezes precisar.",
      },
      {
        icone: "award-line",
        titulo: "Certificado Profissional",
        texto:
          "Certificado profissional válido em todo o território nacional para turbinar o seu currículo.",
      },
      {
        icone: "line-chart-line",
        titulo: "Desenvolvimento Profissional",
        texto:
          "Desenvolva competências para alcançar a sua carreira no mercado de trabalho ou no seu negócio.",
      },
      {
        icone: "user-star-line",
        titulo: "Professores Qualificados",
        texto:
          "Faça os melhores cursos com os melhores especialistas da sua área no conforto de sua casa.",
      },
    ],
  },
  destaque: {
    ativo: false,
    titulo: "Formação para a sua empresa",
    subtitulo: "Capacite a sua equipa",
    texto:
      "Programas à medida para empresas e instituições. Fale connosco e receba uma proposta.",
    botaoTexto: "Pedir proposta",
    botaoLink: "https://wa.me/258860421128",
    imagem: "",
    estilo: "azul",
  },
  cursos: {
    ativo: true,
    titulo: "Cursos Populares",
    modo: "auto",
    max: 6,
    ids: [],
    botaoTexto: "Ver todos os cursos",
    botaoLink: "auth.html",
  },
  equipa: {
    ativo: true,
    titulo: "Faça parte da nossa equipa",
    texto:
      "Partilhe o seu conhecimento como formador na CM CETROPROHC e ajude jovens e profissionais a criarem oportunidades de emprego e autoemprego.",
    botaoTexto: "Candidatar-me",
    botaoLink: "mailto:cm.cetroprohc@gmail.com",
    imagem: "",
  },
  parceiros: {
    ativo: false,
    titulo: "Instituições que colaboram connosco",
    itens: [],
  },
  sobre: {
    ativo: true,
    titulo: "Quem Somos",
    texto:
      "A CM CETROPROHC nasceu em Lichinga como resposta ao desemprego juvenil e à distância entre formação e a prática profissional. A instituição capacita jovens e profissionais para criarem oportunidades de emprego, autoemprego e prestação de serviços, valorizando o talento local e a economia de serviços.",
    valores: [
      {
        icone: "flag-line",
        titulo: "Missão",
        texto:
          "Capacitar jovens e profissionais para criarem oportunidades de emprego, autoemprego e prestação de serviços.",
      },
      {
        icone: "compass-3-line",
        titulo: "Visão",
        texto:
          "Ser referência em formação profissional prática e certificada em Moçambique.",
      },
      {
        icone: "heart-line",
        titulo: "Valores",
        texto:
          "Talento local, prática profissional e compromisso com o mercado de trabalho.",
      },
    ],
    botaoTexto: "Inscreva-se já",
    botaoLink: "auth.html?modo=cadastro",
  },
  depoimentos: {
    ativo: false,
    titulo: "O que os nossos alunos dizem",
    video: "",
    itens: [],
  },
  rodape: {
    descricao:
      "Plataforma oficial de gestão e cursos online. Capacitação prática, rápida e certificada.",
    nuit: "401873724",
    nuel: "105037972",
    endereco: "Lichinga, Niassa, Moçambique",
    telefone: "+258 860421128",
    email: "cm.cetroprohc@gmail.com",
    whatsapp: "258860421128",
    facebook: "",
    instagram: "",
    youtube: "",
    tiktok: "",
    linkedin: "",
    x: "",
    credito: "Desenvolvida por Abdul faquir",
    creditoLink: "https://abdulfaquir.lojium.shop",
  },
};

const S = (n) => ["s", n],
  LS_ = (n, item) => ["l", n, item];
const SITE_SCH = {
  aviso: {
    ativo: "b",
    texto: S(200),
    linkTexto: S(40),
    link: "u",
    cor: "c",
    fechavel: "b",
  },
  marca: { nome: S(60), logo: "u" },
  seo: { titulo: S(90), descricao: S(200) },
  hero: {
    titulo: S(160),
    subtitulo: S(300),
    imagem: "u",
    botaoTexto: S(40),
    botaoLink: "u",
    botao2Texto: S(40),
    botao2Link: "u",
  },
  numeros: {
    ativo: "b",
    itens: LS_(4, { valor: S(20), rotulo: S(50), icone: "i" }),
  },
  inscrever: {
    ativo: "b",
    titulo: S(80),
    video: "y",
    passos: LS_(5, { titulo: S(60), texto: S(160) }),
    titulo2: S(90),
    texto: S(700),
    botaoTexto: S(40),
    botaoLink: "u",
  },
  vantagens: {
    ativo: "b",
    itens: LS_(6, { icone: "i", titulo: S(60), texto: S(200) }),
  },
  destaque: {
    ativo: "b",
    titulo: S(90),
    subtitulo: S(120),
    texto: S(400),
    botaoTexto: S(40),
    botaoLink: "u",
    imagem: "u",
    estilo: ["e", ["azul", "dourado", "escuro"]],
  },
  cursos: {
    ativo: "b",
    titulo: S(80),
    modo: ["e", ["auto", "manual"]],
    max: ["n", 3, 12],
    ids: ["ln", 12],
    botaoTexto: S(40),
    botaoLink: "u",
  },
  equipa: {
    ativo: "b",
    titulo: S(80),
    texto: S(500),
    botaoTexto: S(40),
    botaoLink: "u",
    imagem: "u",
  },
  parceiros: {
    ativo: "b",
    titulo: S(80),
    itens: LS_(12, { nome: S(60), logo: "u", link: "u" }),
  },
  sobre: {
    ativo: "b",
    titulo: S(60),
    texto: S(800),
    valores: LS_(4, { icone: "i", titulo: S(40), texto: S(220) }),
    botaoTexto: S(40),
    botaoLink: "u",
  },
  depoimentos: {
    ativo: "b",
    titulo: S(80),
    video: "y",
    itens: LS_(8, { nome: S(60), foto: "u", texto: S(300) }),
  },
  rodape: {
    descricao: S(300),
    nuit: S(30),
    nuel: S(30),
    endereco: S(120),
    telefone: S(30),
    email: S(100),
    whatsapp: S(20),
    facebook: "u",
    instagram: "u",
    youtube: "u",
    tiktok: "u",
    linkedin: "u",
    x: "u",
    credito: S(80),
    creditoLink: "u",
  },
};
function san(sch, v, d) {
  
  if (Array.isArray(sch)) {
    const [t, a, b] = sch;
    if (t === "s") return v == null ? (d ?? "") : cap(v, a);
    if (t === "n") {
      const n = Number(v);
      return Number.isFinite(n)
        ? Math.min(b, Math.max(a, Math.round(n)))
        : (d ?? a);
    }
    if (t === "e") return a.includes(v) ? v : (d ?? a[0]);
    if (t === "ln")
      return Array.isArray(v)
        ? [...new Set(v.map(Number).filter(Number.isInteger))].slice(0, a)
        : (d ?? []);
    if (t === "l")
      return Array.isArray(v)
        ? v.slice(0, a).map((x) => san(b, x, undefined))
        : (d ?? []);
  }
  if (sch === "b") return typeof v === "boolean" ? v : (d ?? false);
  if (sch === "u")
    return v == null ? (d ?? "") : cap(v, 600) ? urlOk(cap(v, 600)) : "";
  if (sch === "c")
    return /^#[0-9a-f]{6}$/i.test(v || "")
      ? String(v).toLowerCase()
      : (d ?? "#f5b800");
  if (sch === "i")
    return /^[a-z0-9-]{2,40}$/.test(v || "") ? v : (d ?? "star-line");
  if (sch === "y")
    return v == null
      ? (d ?? "")
      : cap(v, 300) && ytId(cap(v, 300))
        ? cap(v, 300)
        : "";
  if (sch && typeof sch === "object") {
    const o = {};
    for (const k of Object.keys(sch))
      o[k] = san(
        sch[k],
        v && typeof v === "object" ? v[k] : undefined,
        d && typeof d === "object" ? d[k] : undefined,
      );
    return o;
  }
  return d;
}
const mesclar = (c) => san(SITE_SCH, c, SITE_DEF);
// ===== SITE:END =====
const vazio = (o) => !o || !Object.keys(o).length;
async function siteRow() {
  const [r] = await Config.findOrCreate({
    where: { chave: "site" },
    defaults: { rascunho: {}, publicado: {} },
  });
  return r;
}
const podeSite = (u, r) =>
  u.codigo === "SUPERADMIN" ||
  (u.codigo === "MKT" && r.responsavel_id === u.id);
async function cursosDe(cfg) {
  if (!cfg.cursos.ativo) return [];
  const todos = await Curso.findAll({
    where: { status: "ativo" },
    order: [["id", "DESC"]],
    limit: 100,
  });
  const l =
    cfg.cursos.modo === "manual"
      ? cfg.cursos.ids
          .map((id) => todos.find((c) => c.id === id))
          .filter(Boolean)
      : todos;
  return l
    .slice(0, cfg.cursos.max)
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      descricao: String(c.descricao || "").slice(0, 160),
      imagem: c.imagem,
      carga_horaria: c.carga_horaria,
      area: c.area,
      preco: c.preco,
      prestacoes: c.prestacoes,
    }));
}

app.get(
  "/api/site",
  wrap(async (req, res) => {
    const r = await siteRow(),
      cfg = mesclar(r.publicado);
    res.set("Cache-Control", "no-store");
    res.json({
      cfg,
      cursos: await cursosDe(cfg),
      publicado_em: r.publicado_em,
    });
  }),
);

app.get(
  "/api/site/preview",
  guard("SUPERADMIN", "MKT"),
  wrap(async (req, res) => {
    const r = await siteRow();
    if (!podeSite(req.user, r)) return nao(res, 403, "Sem permissão");
    const cfg = mesclar(vazio(r.rascunho) ? r.publicado : r.rascunho);
    res.set("Cache-Control", "no-store");
    res.json({ cfg, cursos: await cursosDe(cfg) });
  }),
);
app.get(
  "/api/site/editor",
  guard("SUPERADMIN", "MKT"),
  wrap(async (req, res) => {
    const r = await siteRow(),
      me = req.user,
      resp = r.responsavel_id ? await Usuario.findByPk(r.responsavel_id) : null;
    const base = {
      papel: me.codigo,
      responsavel_id: r.responsavel_id || null,
      responsavel: resp ? resp.nome : null,
    };
    if (!podeSite(me, r)) return res.json({ ...base, semAcesso: true });
    const pub = mesclar(r.publicado),
      rasc = mesclar(vazio(r.rascunho) ? r.publicado : r.rascunho);
    const mkts =
      me.codigo === "SUPERADMIN"
        ? (
            await Usuario.findAll({
              where: { codigo: "MKT" },
              order: [["nome", "ASC"]],
            })
          )
            .filter((u) => u.status !== "bloqueado")
            .map(publico)
        : [];
    res.json({
      ...base,
      rascunho: rasc,
      publicado: pub,
      alterado: JSON.stringify(rasc) !== JSON.stringify(pub),
      publicado_em: r.publicado_em,
      atualizado_em: r.updatedAt,
      mkts,
    });
  }),
);
app.put(
  "/api/site/rascunho",
  guard("SUPERADMIN", "MKT"),
  wrap(async (req, res) => {
    const r = await siteRow();
    if (!podeSite(req.user, r)) return nao(res, 403, "Sem permissão");
    const cfg = mesclar(req.body && req.body.cfg);
    await r.update({ rascunho: cfg, atualizado_por: req.user.id });
    await log(req.user.id, "site_rascunho", "rascunho guardado");
    res.json({
      ok: true,
      cfg,
      alterado: JSON.stringify(cfg) !== JSON.stringify(mesclar(r.publicado)),
    });
  }),
);
app.post(
  "/api/site/publicar",
  guard("SUPERADMIN", "MKT"),
  wrap(async (req, res) => {
    const r = await siteRow();
    if (!podeSite(req.user, r)) return nao(res, 403, "Sem permissão");
    const cfg = mesclar(
        req.body && req.body.cfg
          ? req.body.cfg
          : vazio(r.rascunho)
            ? r.publicado
            : r.rascunho,
      ),
      agora = new Date();
    await r.update({
      rascunho: cfg,
      publicado: cfg,
      publicado_em: agora,
      atualizado_por: req.user.id,
      publicado_por: req.user.id,
    });
    await log(req.user.id, "site_publicar", "página inicial atualizada");
    res.json({ ok: true, cfg, publicado_em: agora });
  }),
);
app.post(
  "/api/site/descartar",
  guard("SUPERADMIN", "MKT"),
  wrap(async (req, res) => {
    const r = await siteRow();
    if (!podeSite(req.user, r)) return nao(res, 403, "Sem permissão");
    const cfg = mesclar(r.publicado);
    await r.update({ rascunho: cfg, atualizado_por: req.user.id });
    await log(req.user.id, "site_descartar", "alterações descartadas");
    res.json({ ok: true, cfg });
  }),
);
app.post(
  "/api/site/restaurar",
  guard("SUPERADMIN", "MKT"),
  wrap(async (req, res) => {
    const r = await siteRow();
    if (!podeSite(req.user, r)) return nao(res, 403, "Sem permissão");
    const cfg = mesclar({});
    await r.update({ rascunho: cfg, atualizado_por: req.user.id });
    await log(
      req.user.id,
      "site_restaurar",
      "rascunho restaurado para o padrão",
    );
    res.json({ ok: true, cfg });
  }),
);

app.post(
  "/api/site/responsavel",
  guard("SUPERADMIN"),
  wrap(async (req, res) => {
    const id =
      req.body && req.body.usuario_id ? Number(req.body.usuario_id) : null;
    let u = null;
    if (id) {
      u = await Usuario.findOne({ where: { id, codigo: "MKT" } });
      if (!u || u.status === "bloqueado")
        return nao(res, 400, "Escolha um agente de marketing válido");
    }
    const r = await siteRow();
    await r.update({ responsavel_id: u ? u.id : null });
    if (u)
      await enviar(
        u.email,
        "Responsabilidade pela página inicial",
        `Olá ${u.nome}, a Direção Geral atribuiu-lhe a responsabilidade de personalizar a página inicial da CM CETROPROHC. Entre no painel e abra "Site (página inicial)": ${base(req)}/auth.html`,
      );
    await log(req.user.id, "site_responsavel", u ? u.email : "Direção Geral");
    res.json({ ok: true, responsavel: u ? u.nome : null });
  }),
);

require("./routes2")(app, { guard, wrap, log, enviar, publico });
require("./routes3")(app, { guard, wrap, log, enviar });
require("./routes_backup")(app, { guard, wrap, log }); 
app.use("/api", (req, res) =>
  res.status(404).json({ erro: "Rota não encontrada" }),
);
process.on("unhandledRejection", (e) =>
  console.error("[unhandledRejection]", e),
);
iniciar()
  .then(() =>
    app.listen(process.env.PORT || 3000, () =>
      console.log("Servidor em http://localhost:" + (process.env.PORT || 3000)),
    ),
  )
  .catch((e) => {
    console.error("Falha ao iniciar:", e.message);
    process.exit(1);
  });
