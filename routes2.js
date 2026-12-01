const { Usuario, Curso, Turma, Inscricao, Carteira } = require("./db");

module.exports = (app, { guard, wrap, log, enviar }) => {
  const bad = (res, m, c = 400) => res.status(c).json({ erro: m });
  const num = (v) => Math.max(0, Number(v) || 0);
  const str = (v, n = 500) => String(v ?? "").slice(0, n);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const url = (v) => /^https?:\/\//.test(v);
  const STAFF = ["SUPERADMIN", "COO", "FOR"];

  app.get("/api/perfil", guard(), (req, res) =>
    res.json({ perfil: req.user.perfil || {}, status: req.user.status }),
  );
  app.put(
    "/api/perfil",
    guard(),
    wrap(async (req, res) => {
      const p = req.body && req.body.perfil;
      if (!p || typeof p !== "object") return bad(res, "Dados inválidos");
      const c = {};
      Object.keys(p)
        .slice(0, 40)
        .forEach((k) => {
          c[str(k, 40)] = str(p[k], 600);
        });
      ["foto", "bi_frente", "bi_verso"].forEach((k) => {
        if (c[k] && !url(c[k])) c[k] = "";
      });
      c.completo = !!(
        c.bi_numero &&
        c.bi_frente &&
        c.bi_verso &&
        c.foto &&
        c.celular
      );
      await req.user.update({
        perfil: c,
        telefone: c.celular || req.user.telefone,
      });
      await log(req.user.id, "perfil", "atualizado");
      res.json({ ok: true, completo: c.completo });
    }),
  );

  // ---- Carteiras
  app.get(
    "/api/carteiras",
    guard(),
    wrap(async (req, res) => {
      const r = req.user.codigo;
      let where = { status: "aprovada" };
      if (r === "SUPERADMIN") where = {};
      else if (r === "FIN") where = { criador_id: req.user.id };
      res.json(await Carteira.findAll({ where, order: [["id", "DESC"]] }));
    }),
  );
  app.post(
    "/api/carteiras",
    guard("FIN", "SUPERADMIN"),
    wrap(async (req, res) => {
      const { banco, numero, titular } = req.body || {};
      if (
        !["mpesa", "emola", "bci", "bim"].includes(banco) ||
        !numero ||
        !titular
      )
        return bad(res, "Banco, número e titular são obrigatórios");
      const c = await Carteira.create({
        banco,
        numero: str(numero, 40),
        titular: str(titular, 80),
        criador_id: req.user.id,
        status: req.user.codigo === "SUPERADMIN" ? "aprovada" : "pendente",
      });
      await log(req.user.id, "carteira", banco);
      res.json(c);
    }),
  );
  app.post(
    "/api/carteiras/:id/aprovar",
    guard("SUPERADMIN"),
    wrap(async (req, res) => {
      const c = await Carteira.findByPk(req.params.id);
      if (!c) return bad(res, "Não encontrada", 404);
      await c.update({
        status:
          req.body && req.body.aprovar === false ? "rejeitada" : "aprovada",
      });
      res.json({ ok: true });
    }),
  );

  // ---- Inscrições e pagamentos
  app.post(
    "/api/inscricoes",
    guard("ALU"),
    wrap(async (req, res) => {
      if (req.user.status !== "ativo")
        return bad(res, "O seu perfil aguarda aprovação da secretaria", 403);
      const c = await Curso.findOne({
        where: { id: (req.body && req.body.curso_id) || 0, status: "ativo" },
      });
      if (!c) return bad(res, "Curso indisponível", 404);
      if (
        await Inscricao.findOne({
          where: { aluno_id: req.user.id, curso_id: c.id },
        })
      )
        return bad(res, "Já inscrito neste curso", 409);
      const pg = [],
        add = (tipo, valor, n) =>
          pg.push({
            n_prestacao: n,
            tipo,
            valor,
            status: valor > 0 ? "PENDENTE" : "PAGO",
            comprovativo: null,
            carteira_id: null,
            data_pagamento: null,
            validado_por_fin: null,
          });
      if (num(c.preco_inscricao) > 0)
        add("inscricao", num(c.preco_inscricao), 0);
      const np = Math.max(1, c.prestacoes || 1);
      for (let i = 1; i <= np; i++)
        add("prestacao", +(num(c.preco) / np).toFixed(2), i);
      if (num(c.preco_certificado) > 0)
        add("certificado", num(c.preco_certificado), 99);
      const i = await Inscricao.create({
        aluno_id: req.user.id,
        curso_id: c.id,
        preco: c.preco,
        preco_certificado: c.preco_certificado,
        preco_inscricao: c.preco_inscricao,
        n_prestacoes: np,
        pagamentos: pg,
      });
      await log(req.user.id, "inscricao", c.nome);
      res.json(i);
    }),
  );
  app.get(
    "/api/inscricoes",
    guard(),
    wrap(async (req, res) => {
      const r = req.user.codigo;
      const where = {};
      if (r === "ALU") where.aluno_id = req.user.id;
      else if (r === "COO")
        where.curso_id = (
          await Curso.findAll({
            where: { coo_id: req.user.id },
            attributes: ["id"],
          })
        ).map((c) => c.id);
      else if (r === "FOR")
        where.turma_id = (
          await Turma.findAll({
            where: { for_id: req.user.id },
            attributes: ["id"],
          })
        ).map((t) => t.id);
      else if (!["SUPERADMIN", "FIN", "SEC"].includes(r))
        return bad(res, "Sem permissão", 403);
      const l = await Inscricao.findAll({
        where,
        order: [["id", "DESC"]],
        limit: 500,
      });
      const cs = await Curso.findAll({
        where: { id: [...new Set(l.map((i) => i.curso_id))] },
        attributes: ["id", "nome"],
      });
      const us = await Usuario.findAll({
        where: { id: [...new Set(l.map((i) => i.aluno_id))] },
        attributes: ["id", "nome", "email"],
      });
      res.json(
        l.map((i) => ({
          ...i.toJSON(),
          curso: (cs.find((c) => c.id === i.curso_id) || {}).nome,
          aluno: (us.find((u) => u.id === i.aluno_id) || {}).nome,
        })),
      );
    }),
  );
  app.post(
    "/api/inscricoes/:id/pagar",
    guard("ALU"),
    wrap(async (req, res) => {
      const i = await Inscricao.findOne({
        where: { id: req.params.id, aluno_id: req.user.id },
      });
      if (!i) return bad(res, "Não encontrada", 404);
      const pg = clone(i.pagamentos),
        idx = pg.findIndex((p) => p.status !== "PAGO");
      if (idx < 0) return bad(res, "Tudo pago");
      const p = pg[idx];
      if (p.status === "EM_ANALISE")
        return bad(res, "Aguarde a validação do pagamento anterior");
      const car = await Carteira.findOne({
        where: {
          id: (req.body && req.body.carteira_id) || 0,
          status: "aprovada",
        },
      });
      const comp = str(req.body && req.body.comprovativo, 600);
      if (!car || !url(comp))
        return bad(res, "Escolha a carteira e envie o comprovativo");
      const rej = p.status === "REJEITADO";
      Object.assign(p, {
        status: "EM_ANALISE",
        comprovativo: comp,
        carteira_id: car.id,
        data_pagamento: new Date().toISOString().slice(0, 10),
      });
      await i.update({ pagamentos: pg });
      if (!rej)
        await car.update({
          saldo_pendente: num(car.saldo_pendente) + num(p.valor),
        });
      await log(req.user.id, "pagamento", `insc ${i.id} #${p.n_prestacao}`);
      res.json({ ok: true });
    }),
  );
  app.post(
    "/api/inscricoes/:id/validar",
    guard("FIN", "SUPERADMIN"),
    wrap(async (req, res) => {
      const i = await Inscricao.findByPk(req.params.id);
      if (!i) return bad(res, "Não encontrada", 404);
      const pg = clone(i.pagamentos),
        p = pg[parseInt(req.body && req.body.idx)];
      if (!p || p.status !== "EM_ANALISE")
        return bad(res, "Pagamento não está em análise");
      const car = await Carteira.findByPk(p.carteira_id);
      if (req.body.aprovar) {
        p.status = "PAGO";
        p.validado_por_fin = req.user.id;
        if (car)
          await car.update({
            saldo_total: num(car.saldo_total) + num(p.valor),
            saldo_pendente: Math.max(0, num(car.saldo_pendente) - num(p.valor)),
          });
      } else p.status = "REJEITADO";
      await i.update({ pagamentos: pg });
      const al = await Usuario.findByPk(i.aluno_id);
      if (al)
        enviar(
          al.email,
          "Pagamento " + (req.body.aprovar ? "aprovado" : "rejeitado"),
          `Olá ${al.nome}, o seu comprovativo foi ${req.body.aprovar ? "aprovado" : "rejeitado. Envie um novo comprovativo"} No sistema CM CETROPROHC.`,
        );
      await log(req.user.id, "validar", `insc ${i.id} ${p.status}`);
      res.json({ ok: true });
    }),
  );
  app.post(
    "/api/inscricoes/:id/turma",
    guard("COO", "SUPERADMIN"),
    wrap(async (req, res) => {
      const i = await Inscricao.findByPk(req.params.id),
        t = await Turma.findByPk(req.body && req.body.turma_id);
      if (!i || !t || t.curso_id !== i.curso_id)
        return bad(res, "Turma inválida para este curso");
      if (req.user.codigo === "COO" && t.coo_id !== req.user.id)
        return bad(res, "Turma de outra coordenação", 403);
      if (
        !i.pagamentos.some((p) => p.status === "PAGO" && p.valor > 0) &&
        i.pagamentos.some((p) => p.valor > 0)
      )
        return bad(res, "O aluno ainda não pagou a primeira parcela");
      if (
        t.max_participantes &&
        (await Inscricao.count({ where: { turma_id: t.id } })) >=
          t.max_participantes
      )
        return bad(res, "Turma cheia");
      await i.update({ turma_id: t.id });
      res.json({ ok: true });
    }),
  );
  app.post(
    "/api/inscricoes/:id/pausar",
    guard("COO", "SUPERADMIN"),
    wrap(async (req, res) => {
      const i = await Inscricao.findByPk(req.params.id);
      if (!i) return bad(res, "Não encontrada", 404);
      await i.update({ pausado: !i.pausado });
      res.json({ pausado: i.pausado });
    }),
  );
  app.post(
    "/api/inscricoes/:id/certificado",
    guard("COO", "SUPERADMIN"),
    wrap(async (req, res) => {
      const i = await Inscricao.findByPk(req.params.id),
        link = str(req.body && req.body.link, 600);
      if (!i || !url(link)) return bad(res, "Link inválido");
      const c = i.pagamentos.find((p) => p.tipo === "certificado");
      if (c && c.status !== "PAGO")
        return bad(res, "Certificado ainda não foi pago");
      const numero =
        (i.certificado && i.certificado.numero) ||
        "CM-" +
          new Date().getFullYear() +
          "-" +
          String(i.id).padStart(5, "0") +
          "-" +
          require("crypto").randomBytes(3).toString("hex").toUpperCase();
      await i.update({
        certificado: {
          link,
          numero,
          estado: "valido",
          emitido_por: req.user.id,
          data: new Date().toISOString().slice(0, 10),
        },
      });
      res.json({ ok: true });
    }),
  );
  app.post(
    "/api/inscricoes/:id/entrega",
    guard("ALU"),
    wrap(async (req, res) => {
      const i = await Inscricao.findOne({
        where: { id: req.params.id, aluno_id: req.user.id },
      });
      if (!i || !i.turma_id || i.pausado)
        return bad(res, "Sem acesso à turma", 403);
      const { exercicio_id, titulo, resposta } = req.body || {};
      if (!resposta) return bad(res, "Escreva a resposta");
      const n = clone(i.notas),
        x = n.find((e) => e.exercicio_id === exercicio_id);
      if (x) {
        x.resposta = str(resposta, 2000);
        x.enviado_em = new Date().toISOString();
      } else
        n.push({
          exercicio_id,
          titulo: str(titulo, 120),
          resposta: str(resposta, 2000),
          enviado_em: new Date().toISOString(),
          nota: null,
          feedback: "",
        });
      await i.update({ notas: n });
      res.json({ ok: true });
    }),
  );

  // ---- Turmas
  const lerTurma = async (req, res) => {
    const t = await Turma.findByPk(req.params.id);
    if (!t) {
      bad(res, "Turma não encontrada", 404);
      return null;
    }
    return t;
  };
  const dono = (req, t) =>
    req.user.codigo === "SUPERADMIN" ||
    (req.user.codigo === "COO" && t.coo_id === req.user.id);
  const edita = (req, t) =>
    dono(req, t) || (req.user.codigo === "FOR" && t.for_id === req.user.id);
  async function membro(req, t) {
    const r = req.user.codigo;
    if (r === "SUPERADMIN") return true;
    if (r === "COO") return t.coo_id === req.user.id;
    if (r === "FOR") return t.for_id === req.user.id;
    if (r === "ALU") {
      const i = await Inscricao.findOne({
        where: { aluno_id: req.user.id, turma_id: t.id },
      });
      return !!i && !i.pausado;
    }
    return false;
  }
  app.get(
    "/api/turmas",
    guard(),
    wrap(async (req, res) => {
      const r = req.user.codigo,
        where = {};
      if (r === "COO") where.coo_id = req.user.id;
      else if (r === "FOR") where.for_id = req.user.id;
      else if (r === "ALU")
        where.id = (
          await Inscricao.findAll({
            where: { aluno_id: req.user.id, pausado: false },
            attributes: ["turma_id"],
          })
        )
          .map((i) => i.turma_id)
          .filter(Boolean);
      else if (r !== "SUPERADMIN") return bad(res, "Sem permissão", 403);
      const l = await Turma.findAll({
        where,
        attributes: { exclude: ["mensagens"] },
        order: [["id", "DESC"]],
      });
      const cs = await Curso.findAll({
        where: { id: [...new Set(l.map((t) => t.curso_id))] },
        attributes: ["id", "nome"],
      });
      const fs = await Usuario.findAll({
        where: { id: l.map((t) => t.for_id).filter(Boolean) },
        attributes: ["id", "nome"],
      });
      res.json(
        l.map((t) => ({
          ...t.toJSON(),
          curso: (cs.find((c) => c.id === t.curso_id) || {}).nome,
          formador: (fs.find((f) => f.id === t.for_id) || {}).nome,
        })),
      );
    }),
  );
  app.get(
    "/api/turmas/:id",
    guard(),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t) return;
      if (!(await membro(req, t))) return bad(res, "Sem acesso à turma", 403);
      const o = t.toJSON();
      delete o.mensagens;
      if (req.user.codigo === "ALU")
        [
          "aulas",
          "materiais",
          "exercicios",
          "exames",
          "trabalhos",
          "avaliacoes",
        ].forEach((k) => {
          o[k] = (o[k] || []).filter((x) => x.visivel);
        });
      res.json(o);
    }),
  );
  app.post(
    "/api/turmas",
    guard("COO", "SUPERADMIN"),
    wrap(async (req, res) => {
      const { nome, curso_id, max_participantes } = req.body || {};
      const c = await Curso.findByPk(curso_id);
      if (!c || !nome) return bad(res, "Nome e curso são obrigatórios");
      if (req.user.codigo === "COO" && c.coo_id !== req.user.id)
        return bad(res, "Curso de outra coordenação", 403);
      res.json(
        await Turma.create({
          nome: str(nome, 100),
          curso_id: c.id,
          coo_id: c.coo_id,
          max_participantes: parseInt(max_participantes) || null,
        }),
      );
    }),
  );
  app.put(
    "/api/turmas/:id/formador",
    guard("COO", "SUPERADMIN"),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t) return;
      if (!dono(req, t)) return bad(res, "Sem permissão", 403);
      const fid = req.body && req.body.for_id;
      if (fid) {
        const f = await Usuario.findOne({
          where: { id: fid, codigo: "FOR", ref: t.coo_id },
        });
        if (!f) return bad(res, "Formador não pertence a esta coordenação");
        enviar(
          f.email,
          "Nova turma atribuída",
          `Olá ${f.nome}, foi-lhe atribuída a turma ${t.nome} na plataforma CM CETROPROHC.`,
        );
      }
      await t.update({ for_id: fid || null });
      res.json({ ok: true });
    }),
  );
  app.put(
    "/api/turmas/:id/estado",
    guard("COO", "SUPERADMIN", "FOR"),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t) return;
      const s = req.body && req.body.status;
      if (!["ativa", "inativa", "concluida"].includes(s))
        return bad(res, "Estado inválido");
      if (!(s === "concluida" ? edita(req, t) : dono(req, t)))
        return bad(res, "Sem permissão", 403);
      await t.update({ status: s });
      res.json({ ok: true });
    }),
  );
  app.put(
    "/api/turmas/:id/regras",
    guard("COO", "SUPERADMIN", "FOR"),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t || !edita(req, t)) return bad(res, "Sem permissão", 403);
      await t.update({ regras: str(req.body && req.body.regras, 2000) });
      res.json({ ok: true });
    }),
  );
  app.delete(
    "/api/turmas/:id",
    guard("COO", "SUPERADMIN"),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t || !dono(req, t)) return bad(res, "Sem permissão", 403);
      if (await Inscricao.count({ where: { turma_id: t.id } }))
        return bad(res, "Remova primeiro os alunos da turma");
      await t.destroy();
      res.json({ ok: true });
    }),
  );
  const LISTAS = [
    "aulas",
    "materiais",
    "exercicios",
    "exames",
    "trabalhos",
    "avaliacoes",
  ];
  app.post(
    "/api/turmas/:id/conteudo",
    guard("COO", "SUPERADMIN", "FOR"),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t || !edita(req, t)) return bad(res, "Sem permissão", 403);
      const { lista, titulo, descricao, link, visivel } = req.body || {};
      if (!LISTAS.includes(lista) || !titulo)
        return bad(res, "Título e tipo são obrigatórios");
      if (link && !url(link))
        return bad(res, "O link deve começar por http(s)://");
      await t.update({
        [lista]: [
          ...(t[lista] || []),
          {
            id: Date.now(),
            titulo: str(titulo, 120),
            descricao: str(descricao, 1500),
            link: str(link, 600),
            visivel: visivel !== false,
          },
        ],
      });
      res.json({ ok: true });
    }),
  );
  app.delete(
    "/api/turmas/:id/conteudo/:lista/:cid",
    guard("COO", "SUPERADMIN", "FOR"),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t || !edita(req, t) || !LISTAS.includes(req.params.lista))
        return bad(res, "Sem permissão", 403);
      await t.update({
        [req.params.lista]: (t[req.params.lista] || []).filter(
          (x) => String(x.id) !== req.params.cid,
        ),
      });
      res.json({ ok: true });
    }),
  );

  // ---- Mensagens 
  app.get(
    "/api/turmas/:id/mensagens",
    guard(),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t) return;
      if (!(await membro(req, t))) return bad(res, "Sem acesso", 403);
      const d = Number(req.query.desde) || 0;
      res.json(
        (t.mensagens || [])
          .filter((m) => m.ts > d)
          .map((m) => ({ ...m, vistos: undefined })),
      );
    }),
  );
  app.post(
    "/api/turmas/:id/mensagens",
    guard(),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t) return;
      if (!(await membro(req, t))) return bad(res, "Sem acesso", 403);
      const b = req.body || {},
        conteudo = b.tipo === "conteudo";
      if (conteudo && !edita(req, t))
        return bad(res, "Só o formador envia conteúdos", 403);
      const texto = str(b.texto, 1000);
      if (!texto && !conteudo) return bad(res, "Mensagem vazia");
      const m = {
        id: Date.now() + "" + Math.floor(Math.random() * 1000),
        uid: req.user.id,
        nome: req.user.nome,
        codigo: req.user.codigo,
        texto,
        tipo: conteudo ? "conteudo" : "texto",
        ref:
          conteudo && b.ref
            ? {
                titulo: str(b.ref.titulo, 120),
                descricao: str(b.ref.descricao, 1500),
                link: str(b.ref.link, 600),
              }
            : null,
        ts: Date.now(),
        vistos: [req.user.id],
      };
      await t.update({ mensagens: [...(t.mensagens || []), m].slice(-200) });
      res.json({ ok: true });
    }),
  );
  app.post(
    "/api/turmas/:id/ack",
    guard(),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t) return;
      if (!(await membro(req, t))) return bad(res, "Sem acesso", 403);
      const ids = new Set((req.body && req.body.ids) || []);
      const ins = await Inscricao.findAll({
        where: { turma_id: t.id, pausado: false },
        attributes: ["aluno_id"],
      });
      const todos = [
        ...new Set(
          [t.coo_id, t.for_id, ...ins.map((i) => i.aluno_id)].filter(Boolean),
        ),
      ];
      const nova = (t.mensagens || [])
        .map((m) =>
          ids.has(m.id) && !m.vistos.includes(req.user.id)
            ? { ...m, vistos: [...m.vistos, req.user.id] }
            : m,
        )
        .filter((m) => !todos.every((u) => m.vistos.includes(u)));
      await t.update({ mensagens: nova });
      res.json({ ok: true });
    }),
  );

  // ---- Notas, resultados
  app.post(
    "/api/inscricoes/:id/nota",
    guard("COO", "SUPERADMIN", "FOR"),
    wrap(async (req, res) => {
      const i = await Inscricao.findByPk(req.params.id),
        t = i && i.turma_id && (await Turma.findByPk(i.turma_id));
      if (!t || !edita(req, t)) return bad(res, "Sem permissão", 403);
      const { exercicio_id, titulo, nota, feedback } = req.body || {},
        v = Number(nota);
      if (!(v >= 0 && v <= 20)) return bad(res, "Nota entre 0 e 20");
      const n = clone(i.notas);
      let x = n.find((e) => e.exercicio_id === exercicio_id);
      if (!x) {
        x = {
          exercicio_id,
          titulo: str(titulo, 120),
          resposta: "",
          enviado_em: null,
        };
        n.push(x);
      }
      x.nota = v;
      x.feedback = str(feedback, 500);
      const ns = n.filter((e) => e.nota !== null && e.nota !== undefined);
      await i.update({
        notas: n,
        desempenho: {
          ...i.desempenho,
          media: +(ns.reduce((a, e) => a + e.nota, 0) / ns.length).toFixed(2),
        },
      });
      res.json({ ok: true });
    }),
  );

  app.get(
    "/api/turmas/:id/resultados.csv",
    guard("COO", "SUPERADMIN", "FOR"),
    wrap(async (req, res) => {
      const t = await lerTurma(req, res);
      if (!t || !edita(req, t)) return bad(res, "Sem permissão", 403);
      const l = await Inscricao.findAll({ where: { turma_id: t.id } });
      const us = await Usuario.findAll({
        where: { id: l.map((i) => i.aluno_id) },
        attributes: ["id", "nome", "email"],
      });
      const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
      const rows = [
        ["Aluno", "Email", "Média", "Certificado pago", "Certificado emitido"]
          .map(q)
          .join(";"),
      ].concat(
        l.map((i) => {
          const u = us.find((x) => x.id === i.aluno_id) || {},
            c = i.pagamentos.find((p) => p.tipo === "certificado");
          return [
            u.nome,
            u.email,
            (i.desempenho || {}).media ?? "",
            c ? (c.status === "PAGO" ? "Sim" : "Não") : "Gratuito",
            i.certificado && i.certificado.link ? "Sim" : "Não",
          ]
            .map(q)
            .join(";");
        }),
      );
      res
        .set({
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="resultados_turma_${t.id}.csv"`,
        })
        .send("\ufeff" + rows.join("\r\n"));
    }),
  );
};
