// routes_backup.js · Backup e restauro da base de dados
const express = require("express");
const { Op } = require("sequelize");
const db = require("./db");
const { sequelize } = db;

const TABELAS = [
  { nome: "cm_usuarios", model: db.Usuario, unicos: ["email"] },
  { nome: "cm_cursos", model: db.Curso, unicos: [] },
  { nome: "cm_turmas", model: db.Turma, unicos: [] },
  { nome: "cm_inscricao", model: db.Inscricao, unicos: [] },
  { nome: "cm_carteiras", model: db.Carteira, unicos: [] },
  { nome: "cm_produtos", model: db.Produto, unicos: [] },
  { nome: "cm_pedidos", model: db.Pedido, unicos: [] },
  { nome: "cm_cupons", model: db.Cupom, unicos: ["codigo"] },
  { nome: "cm_campanhas", model: db.Campanha, unicos: ["codigo_ref"] },
  { nome: "cm_leads", model: db.Lead, unicos: [] },
  { nome: "cm_tickets", model: db.Ticket, unicos: [] },
  { nome: "cm_config", model: db.Config, unicos: [], chave: true }, // chave primária = "chave"
  { nome: "cm_auditoria", model: db.Auditoria, unicos: [] },
];
const MAPA = Object.fromEntries(TABELAS.map((t) => [t.nome, t]));
const LOTE_MAX_LINHAS = 500;
const LOTE_MAX_BYTES = 2.5 * 1024 * 1024;

module.exports = function (app, { guard, wrap, log }) {
  const so = guard("SUPERADMIN");

  app.get(
    "/api/backup/info",
    so,
    wrap(async (req, res) => {
      const tabelas = [];
      for (const t of TABELAS)
        tabelas.push({ nome: t.nome, total: await t.model.count() });
      res.set("Cache-Control", "no-store");
      res.json({ tabelas });
    }),
  );

  app.get(
    "/api/backup/exportar",
    so,
    wrap(async (req, res) => {
      const t = MAPA[req.query.tabela];
      if (!t) return res.status(400).json({ erro: "Tabela inválida" });
      res.set("Cache-Control", "no-store");
      if (t.chave) {
        const linhas = await t.model.findAll({ raw: true });
        return res.json({ linhas, fim: true });
      }
      const depois = Number(req.query.depois) || 0;
      const lote = await t.model.findAll({
        where: { id: { [Op.gt]: depois } },
        order: [["id", "ASC"]],
        limit: LOTE_MAX_LINHAS,
        raw: true,
      });
      const linhas = [];
      let bytes = 0;
      for (const r of lote) {
        const n = JSON.stringify(r).length;
        if (linhas.length && bytes + n > LOTE_MAX_BYTES) break;
        linhas.push(r);
        bytes += n;
      }
      const fim = linhas.length === lote.length && lote.length < LOTE_MAX_LINHAS;
      res.json({
        linhas,
        ultimo: linhas.length ? linhas[linhas.length - 1].id : depois,
        fim,
      });
    }),
  );

  app.post(
    "/api/backup/restaurar",
    so,
    express.json({ limit: "4mb" }),
    wrap(async (req, res) => {
      const { tabela, linhas } = req.body || {};
      const t = MAPA[tabela];
      if (!t || !Array.isArray(linhas))
        return res.status(400).json({ erro: "Pedido inválido" });

      const attrs = Object.keys(t.model.rawAttributes);
      const limpas = linhas
        .filter((r) => r && typeof r === "object")
        .map((r) => {
          const o = {};
          for (const k of attrs) if (r[k] !== undefined) o[k] = r[k];
          return o;
        });
      const r = { recebidas: linhas.length, inseridas: 0, existentes: 0, erros: [] };

      if (t.chave) {
        for (const o of limpas) {
          try {
            if (!o.chave) throw new Error("registo sem chave");
            await t.model.upsert(o);
            r.inseridas++;
          } catch (e) {
            r.erros.push(e.message);
          }
        }
        r.erros = r.erros.slice(0, 5);
        return res.json(r);
      }

      if (tabela === "cm_usuarios")
        limpas.forEach((o) => {
          if (o.email) o.email = String(o.email).toLowerCase().trim();
        });

      const existentes = new Set();
      const ids = limpas.map((o) => o.id).filter(Number.isInteger);
      if (ids.length) {
        const ex = await t.model.findAll({ where: { id: ids }, attributes: ["id"], raw: true });
        ex.forEach((x) => existentes.add("id:" + x.id));
      }
      for (const u of t.unicos) {
        const vals = [...new Set(limpas.map((o) => o[u]).filter(Boolean))];
        if (!vals.length) continue;
        const ex = await t.model.findAll({ where: { [u]: vals }, attributes: [u], raw: true });
        ex.forEach((x) => existentes.add(u + ":" + x[u]));
      }

      const novas = [];
      const vistos = new Set();
      for (const o of limpas) {
        if (!Number.isInteger(o.id)) {
          r.erros.push("registo sem id");
          continue;
        }
        const chaves = ["id:" + o.id, ...t.unicos.filter((u) => o[u]).map((u) => u + ":" + o[u])];
        if (chaves.some((k) => existentes.has(k) || vistos.has(k))) {
          r.existentes++;
          continue;
        }
        chaves.forEach((k) => vistos.add(k));
        novas.push(o);
      }

      if (novas.length) {
        try {
          await t.model.bulkCreate(novas, {
            validate: false,
            hooks: false,
            ignoreDuplicates: true,
            returning: false,
          });
          r.inseridas += novas.length;
        } catch (e) {
          for (const o of novas) {
            try {
              await t.model.create(o, { hooks: false });
              r.inseridas++;
            } catch (e2) {
              r.erros.push(`#${o.id}: ${e2.message}`);
            }
          }
        }
        await sequelize.query(
          `SELECT setval(pg_get_serial_sequence('"${t.nome}"','id'),
             COALESCE((SELECT MAX(id) FROM "${t.nome}"),1),
             (SELECT MAX(id) IS NOT NULL FROM "${t.nome}"))`,
        );
      }
      r.erros = r.erros.slice(0, 5);
      res.json(r);
    }),
  );

  app.post(
    "/api/backup/registar",
    so,
    wrap(async (req, res) => {
      const { acao, detalhe } = req.body || {};
      if (!["backup_exportar", "backup_restaurar"].includes(acao))
        return res.status(400).json({ erro: "Ação inválida" });
      await log(req.user.id, acao, String(detalhe || "").slice(0, 500));
      res.json({ ok: true });
    }),
  );
};
