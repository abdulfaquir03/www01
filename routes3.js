const {
  Usuario,
  Curso,
  Inscricao,
  Carteira,
  Produto,
  Pedido,
  Cupom,
  Campanha,
  Lead,
  Ticket,
  Auditoria,
} = require("./db");


const COM = Number(process.env.COMISSAO_MKT) || 20;
const crypto = require("crypto");

const fn = (app, { guard, wrap, log, enviar }) => {
  const bad = (res, m, c = 400) => res.status(c).json({ erro: m });
  const num = (v) => Math.max(0, Number(v) || 0);
  const str = (v, n = 500) => String(v ?? "").slice(0, n);
  const url = (v) => /^https?:\/\//.test(v);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  app.get(
    "/api/validar/:n",
    wrap(async (req, res) => {
      const n = str(req.params.n, 40).trim().toUpperCase();
      const i = await Inscricao.findOne({
        where: { certificado: { numero: n } },
      });
      if (!i) return bad(res, "Certificado não encontrado", 404);
      const [al, c] = await Promise.all([
        Usuario.findByPk(i.aluno_id),
        Curso.findByPk(i.curso_id),
      ]);
      res.json({
        numero: n,
        nome: al && al.nome,
        curso: c && c.nome,
        carga_horaria: c && c.carga_horaria,
        data: i.certificado.data,
        estado: i.certificado.estado || "valido",
      });
    }),
  );
  app.post(
    "/api/inscricoes/:id/revogar",
    guard("COO", "SUPERADMIN"),
    wrap(async (req, res) => {
      const i = await Inscricao.findByPk(req.params.id),
        c = i && (await Curso.findByPk(i.curso_id));
      if (!i || !i.certificado || !i.certificado.numero)
        return bad(res, "Sem certificado emitido", 404);
      if (req.user.codigo === "COO" && c.coo_id !== req.user.id)
        return bad(res, "Sem permissão", 403);
      if (!req.body || !req.body.motivo) return bad(res, "Indique o motivo");
      await i.update({
        certificado: {
          ...i.certificado,
          estado: "revogado",
          motivo: str(req.body.motivo, 300),
        },
      });
      await log(req.user.id, "revogar_cert", i.certificado.numero);
      res.json({ ok: true });
    }),
  );

  app.post(
    "/api/usuarios/:id/conferir",
    guard("SEC", "SUPERADMIN"),
    wrap(async (req, res) => {
      const u = await Usuario.findOne({
        where: { id: req.params.id, codigo: "ALU" },
      });
      if (!u) return bad(res, "Aluno não encontrado", 404);
      const p = clone(u.perfil || {});
      if (req.body && req.body.ok) {
        if (!p.completo)
          return bad(res, "O perfil do aluno ainda está incompleto");
        p.conferido_por = req.user.id;
        delete p.pendencia;
        await u.update({ perfil: p, status: "ativo" });
      } else {
        if (!req.body || !req.body.motivo)
          return bad(res, "Indique o que deve ser corrigido");
        p.pendencia = str(req.body.motivo, 300);
        await u.update({ perfil: p, status: "inativo" });
        enviar(
          u.email,
          "Correção de dados",
          `Olá ${u.nome}, a secretaria pede a correção dos seus dados: ${p.pendencia}`,
        );
      }
      await log(req.user.id, "conferir", u.email);
      res.json({ ok: true });
    }),
  );

  // ---- Loja
  app.get(
    "/api/produtos",
    wrap(async (req, res) =>
      res.json(
        await Produto.findAll({
          where: { ativo: true },
          attributes: { exclude: ["link_digital"] },
          order: [["id", "DESC"]],
        }),
      ),
    ),
  );

  app.get(
    "/api/produtos/todos",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) =>
      res.json(await Produto.findAll({ order: [["id", "DESC"]] })),
    ),
  );

  app.post(
    "/api/produtos",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) => {
      const b = req.body || {};
      if (
        !b.nome ||
        !(Number(b.preco) >= 0) ||
        !["digital", "fisico"].includes(b.tipo)
      )
        return bad(res, "Nome, preço e tipo são obrigatórios");
      if (b.tipo == "digital" && !url(b.link_digital || ""))
        return bad(
          res,
          "Produto digital precisa de link de entrega (http/https)",
        );
      res.json(
        await Produto.create({
          nome: str(b.nome, 120),
          descricao: str(b.descricao, 1000),
          imagem: url(b.imagem || "") ? b.imagem : null,
          preco: num(b.preco),
          tipo: b.tipo,
          link_digital: b.tipo == "digital" ? b.link_digital : null,
          stock: b.stock === "" || b.stock == null ? null : parseInt(b.stock),
          criador_id: req.user.id,
        }),
      );
    }),
  );

  app.put(
    "/api/produtos/:id",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) => {
      const p = await Produto.findByPk(req.params.id);
      if (!p) return bad(res, "Não encontrado", 404);
      const b = req.body || {},
        d = {};
      if ("ativo" in b) d.ativo = !!b.ativo;
      if ("stock" in b)
        d.stock = b.stock === "" || b.stock == null ? null : parseInt(b.stock);
      if ("preco" in b) d.preco = num(b.preco);
      await p.update(d);
      res.json({ ok: true });
    }),
  );

  app.get(
    "/api/cupons",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) =>
      res.json(await Cupom.findAll({ order: [["id", "DESC"]] })),
    ),
  );
  
  app.post(
    "/api/cupons",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) => {
      const c = str(req.body && req.body.codigo, 30)
          .trim()
          .toUpperCase(),
        p = parseInt(req.body && req.body.percentagem);
      if (!c || !(p >= 1 && p <= 90))
        return bad(res, "Código e percentagem (1-90)");
      if (await Cupom.findOne({ where: { codigo: c } }))
        return bad(res, "Cupão já existe", 409);
      res.json(await Cupom.create({ codigo: c, percentagem: p }));
    }),
  );
  app.put(
    "/api/cupons/:id",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) => {
      const c = await Cupom.findByPk(req.params.id);
      if (!c) return bad(res, "Não encontrado", 404);
      await c.update({ ativo: !!req.body.ativo });
      res.json({ ok: true });
    }),
  );

  app.post(
    "/api/pedidos",
    guard("ALU"),
    wrap(async (req, res) => {
      const itens = Array.isArray(req.body && req.body.itens)
        ? req.body.itens.slice(0, 30)
        : [];
      if (!itens.length) return bad(res, "Carrinho vazio");
      const ps = await Produto.findAll({
        where: { id: itens.map((i) => +i.id), ativo: true },
      });
      let total = 0;
      const snap = [];
      for (const it of itens) {
        const p = ps.find((x) => x.id === +it.id),
          q = Math.floor(Number(it.qtd));
        if (!p || !(q >= 1 && q <= 99)) return bad(res, "Produto inválido");
        if (p.stock !== null && p.stock < q)
          return bad(res, `Sem stock suficiente: ${p.nome}`);
        total += num(p.preco) * q;
        snap.push({
          id: p.id,
          nome: p.nome,
          preco: num(p.preco),
          qtd: q,
          tipo: p.tipo,
        });
      }
      let desc = 0,
        cod = null;
      if (req.body.cupom) {
        const c = await Cupom.findOne({
          where: {
            codigo: str(req.body.cupom, 30).trim().toUpperCase(),
            ativo: true,
          },
        });
        if (!c) return bad(res, "Cupão inválido");
        desc = +((total * c.percentagem) / 100).toFixed(2);
        cod = c.codigo;
      }
      for (const s of snap) {
        const p = ps.find((x) => x.id === s.id);
        if (p.stock !== null) await p.update({ stock: p.stock - s.qtd });
      }
      const o = await Pedido.create({
        aluno_id: req.user.id,
        itens: snap,
        total: +(total - desc).toFixed(2),
        cupom: cod,
        desconto: desc,
      });
      await log(req.user.id, "pedido", String(o.id));
      res.json(o);
    }),
  );
  app.get(
    "/api/pedidos",
    guard(),
    wrap(async (req, res) => {
      const r = req.user.codigo,
        where = {};
      if (r === "ALU") where.aluno_id = req.user.id;
      else if (!["MKT", "FIN", "SEC", "SUPERADMIN"].includes(r))
        return bad(res, "Sem permissão", 403);
      const l = await Pedido.findAll({
        where,
        order: [["id", "DESC"]],
        limit: 300,
      });
      const us = await Usuario.findAll({
        where: { id: [...new Set(l.map((o) => o.aluno_id))] },
        attributes: ["id", "nome"],
      });
      const pd =
        r === "ALU"
          ? await Produto.findAll({
              where: {
                id: [...new Set(l.flatMap((o) => o.itens.map((i) => i.id)))],
              },
            })
          : [];
      res.json(
        l.map((o) => {
          const j = o.toJSON();
          j.aluno = (us.find((u) => u.id === o.aluno_id) || {}).nome;
          if (r === "ALU" && ["PAGO", "ENTREGUE"].includes(o.status))
            j.entregas = o.itens
              .filter((i) => i.tipo == "digital")
              .map((i) => ({
                nome: i.nome,
                link: (pd.find((p) => p.id === i.id) || {}).link_digital,
              }));
          return j;
        }),
      );
    }),
  );
  app.post(
    "/api/pedidos/:id/pagar",
    guard("ALU"),
    wrap(async (req, res) => {
      const o = await Pedido.findOne({
        where: { id: req.params.id, aluno_id: req.user.id },
      });
      if (!o || !["PENDENTE", "REJEITADO"].includes(o.status))
        return bad(res, "Pedido não aceita pagamento");
      const car = await Carteira.findOne({
          where: {
            id: (req.body && req.body.carteira_id) || 0,
            status: "aprovada",
          },
        }),
        comp = str(req.body && req.body.comprovativo, 600);
      if (!car || !url(comp))
        return bad(res, "Escolha a carteira e envie o comprovativo");
      const rej = o.status === "REJEITADO";
      await o.update({
        status: "EM_ANALISE",
        comprovativo: comp,
        carteira_id: car.id,
      });
      if (!rej)
        await car.update({
          saldo_pendente: num(car.saldo_pendente) + num(o.total),
        });
      res.json({ ok: true });
    }),
  );
  app.post(
    "/api/pedidos/:id/validar",
    guard("FIN", "SUPERADMIN"),
    wrap(async (req, res) => {
      const o = await Pedido.findByPk(req.params.id);
      if (!o || o.status !== "EM_ANALISE")
        return bad(res, "Pedido não está em análise");
      const car = await Carteira.findByPk(o.carteira_id);
      if (req.body && req.body.aprovar) {
        await o.update({ status: "PAGO", validado_por: req.user.id });
        if (car)
          await car.update({
            saldo_total: num(car.saldo_total) + num(o.total),
            saldo_pendente: Math.max(0, num(car.saldo_pendente) - num(o.total)),
          });
      } else await o.update({ status: "REJEITADO" });
      await log(req.user.id, "validar_pedido", o.id + " " + o.status);
      res.json({ ok: true });
    }),
  );
  app.post(
    "/api/pedidos/:id/estado",
    guard("MKT", "SEC", "SUPERADMIN"),
    wrap(async (req, res) => {
      const o = await Pedido.findByPk(req.params.id),
        s = req.body && req.body.status;
      if (!o) return bad(res, "Não encontrado", 404);
      if (s === "ENTREGUE" && o.status === "PAGO")
        await o.update({ status: "ENTREGUE" });
      else if (
        s === "DEVOLVIDO" &&
        ["PAGO", "ENTREGUE"].includes(o.status) &&
        req.user.codigo !== "SEC"
      ) {
        for (const it of o.itens) {
          const p = await Produto.findByPk(it.id);
          if (p && p.stock !== null)
            await p.update({ stock: p.stock + it.qtd });
        }
        await o.update({ status: "DEVOLVIDO" });
      } else return bad(res, "Transição não permitida");
      await log(req.user.id, "pedido_estado", o.id + " " + s);
      res.json({ ok: true });
    }),
  );

  // ---- Marketing e CRM
  const meus = (req) =>
    req.user.codigo === "SUPERADMIN"
      ? {}
      : { [req.user.codigo === "MKT" ? "responsavel_id" : "x"]: req.user.id };
  app.get(
    "/api/campanhas",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) =>
      res.json(
        await Campanha.findAll({
          where:
            req.user.codigo === "MKT" ? { responsavel_id: req.user.id } : {},
          order: [["id", "DESC"]],
        }),
      ),
    ),
  );
  app.post(
    "/api/campanhas",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) => {
      if (!req.body || !req.body.nome) return bad(res, "Nome obrigatório");
      res.json(
        await Campanha.create({
          nome: str(req.body.nome, 100),
          canal: str(req.body.canal, 40),
          codigo_ref: crypto.randomBytes(3).toString("hex").toUpperCase(),
          responsavel_id: req.user.id,
        }),
      );
    }),
  );
  app.put(
    "/api/campanhas/:id",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) => {
      const c = await Campanha.findByPk(req.params.id);
      if (!c || (req.user.codigo === "MKT" && c.responsavel_id !== req.user.id))
        return bad(res, "Sem permissão", 403);
      await c.update({ ativa: !!req.body.ativa });
      res.json({ ok: true });
    }),
  );
  app.get(
    "/api/leads",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) =>
      res.json(
        await Lead.findAll({
          where: req.user.codigo === "MKT" ? { mkt_id: req.user.id } : {},
          order: [["id", "DESC"]],
          limit: 500,
        }),
      ),
    ),
  );
  app.post(
    "/api/leads",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) => {
      const b = req.body || {};
      if (!b.nome || !b.contacto)
        return bad(res, "Nome e contacto são obrigatórios");
      res.json(
        await Lead.create({
          nome: str(b.nome, 100),
          contacto: str(b.contacto, 100),
          curso_id: parseInt(b.curso_id) || null,
          campanha_id: parseInt(b.campanha_id) || null,
          nota: str(b.nota, 500),
          mkt_id: req.user.id,
        }),
      );
    }),
  );
  app.put(
    "/api/leads/:id",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) => {
      const l = await Lead.findByPk(req.params.id);
      if (!l || (req.user.codigo === "MKT" && l.mkt_id !== req.user.id))
        return bad(res, "Sem permissão", 403);
      if (
        !["NOVO", "CONTACTADO", "CONVERTIDO", "PERDIDO"].includes(
          req.body.estado,
        )
      )
        return bad(res, "Estado inválido");
      await l.update({
        estado: req.body.estado,
        nota: str(req.body.nota ?? l.nota, 500),
      });
      res.json({ ok: true });
    }),
  );
  app.get(
    "/api/mkt/resumo",
    guard("MKT", "SUPERADMIN"),
    wrap(async (req, res) => {
      const cs = await Campanha.findAll({
          where:
            req.user.codigo === "MKT" ? { responsavel_id: req.user.id } : {},
        }),
        ids = cs.map((c) => c.id);
      const leads = await Lead.findAll({ where: { campanha_id: ids } }),
        als = await Usuario.findAll({
          where: { origem_campanha: ids },
          attributes: ["id", "origem_campanha"],
        });
      const ins = await Inscricao.findAll({
        where: { aluno_id: als.map((a) => a.id) },
        order: [["id", "ASC"]],
      });
      const out = cs.map((c) => {
        let mat = 0,
          com = 0;
        als
          .filter((a) => a.origem_campanha === c.id)
          .forEach((a) => {
            for (const i of ins.filter((x) => x.aluno_id === a.id)) {
              const p =
                i.pagamentos.find(
                  (x) =>
                    x.tipo === "inscricao" &&
                    x.status === "PAGO" &&
                    x.valor > 0,
                ) ||
                i.pagamentos.find(
                  (x) =>
                    x.tipo === "prestacao" &&
                    x.status === "PAGO" &&
                    x.valor > 0,
                );
              if (p) {
                mat++;
                com += (p.valor * COM) / 100;
                break;
              }
            }
          });
        return {
          id: c.id,
          nome: c.nome,
          codigo_ref: c.codigo_ref,
          leads: leads.filter((l) => l.campanha_id === c.id).length,
          convertidos: leads.filter(
            (l) => l.campanha_id === c.id && l.estado === "CONVERTIDO",
          ).length,
          matriculas: mat,
          comissao: +com.toFixed(2),
        };
      });
      res.json({
        percentagem: COM,
        campanhas: out,
        total: +out.reduce((a, c) => a + c.comissao, 0).toFixed(2),
      });
    }),
  );

  // ---- Suporte e auditoria
  app.get(
    "/api/tickets",
    guard(),
    wrap(async (req, res) => {
      const all = ["SEC", "SUPERADMIN"].includes(req.user.codigo),
        l = await Ticket.findAll({
          where: all ? {} : { user_id: req.user.id },
          order: [["id", "DESC"]],
          limit: 300,
        });
      const us = await Usuario.findAll({
        where: { id: [...new Set(l.map((t) => t.user_id))] },
        attributes: ["id", "nome"],
      });
      res.json(
        l.map((t) => ({
          ...t.toJSON(),
          autor: (us.find((u) => u.id === t.user_id) || {}).nome,
        })),
      );
    }),
  );
  app.post(
    "/api/tickets",
    guard(),
    wrap(async (req, res) => {
      const b = req.body || {};
      if (!b.assunto || !b.mensagem)
        return bad(res, "Assunto e mensagem são obrigatórios");
      res.json(
        await Ticket.create({
          user_id: req.user.id,
          assunto: str(b.assunto, 120),
          mensagem: str(b.mensagem, 1500),
        }),
      );
    }),
  );
  app.post(
    "/api/tickets/:id/responder",
    guard("SEC", "SUPERADMIN"),
    wrap(async (req, res) => {
      const t = await Ticket.findByPk(req.params.id),
        r = str(req.body && req.body.resposta, 1500);
      if (!t || !r) return bad(res, "Resposta obrigatória");
      await t.update({
        resposta: r,
        status: "respondido",
        resp_id: req.user.id,
      });
      const u = await Usuario.findByPk(t.user_id);
      if (u)
        enviar(
          u.email,
          "Resposta ao seu pedido de suporte",
          `Assunto: ${t.assunto}\n\n${r}`,
        );
      res.json({ ok: true });
    }),
  );
  app.get(
    "/api/auditoria",
    guard("SUPERADMIN"),
    wrap(async (req, res) => {
      const l = await Auditoria.findAll({
          order: [["id", "DESC"]],
          limit: 200,
        }),
        us = await Usuario.findAll({
          where: { id: [...new Set(l.map((a) => a.user_id).filter(Boolean))] },
          attributes: ["id", "nome"],
        });
      res.json(
        l.map((a) => ({
          ...a.toJSON(),
          autor: (us.find((u) => u.id === a.user_id) || {}).nome,
        })),
      );
    }),
  );
};
fn.registarOrigem = async (u, ref) => {
  if (!ref) return;
  const c = await Campanha.findOne({
    where: { codigo_ref: String(ref).slice(0, 30).toUpperCase(), ativa: true },
  });
  if (!c) return;
  await u.update({ origem_campanha: c.id, mkt_id: c.responsavel_id });
  await Lead.create({
    nome: u.nome,
    contacto: u.email,
    campanha_id: c.id,
    mkt_id: c.responsavel_id,
    estado: "CONVERTIDO",
    aluno_id: u.id,
  });
};
module.exports = fn;
