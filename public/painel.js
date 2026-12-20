const API_IMG = 'https://lojium.google.com/macros/s/A/execKfycbxpNRGKsVmJp4Yy6kNFVPa68buikeX903xUSpGHL9Qsaxm8BJ63KEY7-s0f9LiCR3GHsg';
let R, U, P = {}, MAIN, CUR = 'dash', NAV = 0, SALA, CART = {}, PRODS = [], SITE = null;
const AFT = {};                                                
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = n => `<i class="ri-${n}"></i>`;
const money = v => Number(v || 0).toLocaleString('pt-PT') + ' MZN';
const tag = s => `<span class="tag ${esc(s)}">${esc(s)}</span>`;


const LDR = {
  n: 0, el: null,
  init() {
    if (this.el) return;
    const st = document.createElement('style');
    st.textContent = `#ldr{position:fixed;top:0;left:0;right:0;height:5px;z-index:9999;pointer-events:none;opacity:0;transition:opacity .15s;background:rgba(29,78,216,.22);overflow:hidden}
#ldr.on{opacity:1}
#ldr:after{content:"";position:absolute;top:0;bottom:0;width:42%;border-radius:0 6px 6px 0;background:linear-gradient(90deg,#1d4ed8,#f5b800 55%,#1d4ed8);box-shadow:0 0 14px 3px rgba(245,184,0,.75),0 0 10px 2px rgba(29,78,216,.7);animation:ldb 1s ease-in-out infinite}
@keyframes ldb{0%{left:-42%}100%{left:100%}}
@keyframes ldr{to{transform:rotate(360deg)}}
button[data-busy],.btn[data-busy],button:disabled{opacity:.55;cursor:progress;pointer-events:none}
.btn[data-busy]:after{content:"";display:inline-block;width:11px;height:11px;margin-left:.45rem;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;vertical-align:-1px;animation:ldr .7s linear infinite}
[data-busy]{pointer-events:none}
.kp>div[data-a]{cursor:pointer;transition:filter .15s}.kp>div[data-a]:hover{filter:brightness(1.06)}
.md{position:relative}.md.wide{max-width:660px}.md>h3{padding-right:2rem}.mx{position:absolute;top:.7rem;right:.8rem;width:auto!important;background:none;border:0;font-size:1.4rem;line-height:1;cursor:pointer;color:#667085;padding:.2rem}.mx:hover{color:#111}
.toast{max-width:90vw;text-align:center}
.uh{display:flex;align-items:center;gap:.9rem;margin-bottom:1rem}.uh h4{font-size:1.1rem;margin-bottom:.25rem}.uh p{margin:0}
.uav{flex:none;width:62px;height:62px;border-radius:50%;object-fit:cover;background:#1d4ed8;color:#fff;display:grid;place-items:center;font-weight:700;font-size:1.5rem;border:3px solid #dbe4fb}
.dg{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.55rem;margin-bottom:.9rem}
.dg>div{background:#f4f6fb;border-radius:10px;padding:.55rem .8rem;min-width:0}.dg span{display:block;font-size:.7rem;color:#667085;text-transform:uppercase;letter-spacing:.04em}.dg b{display:block;font-size:.88rem;font-weight:600;word-break:break-word}
.dh{font-size:.78rem;text-transform:uppercase;letter-spacing:.06em;color:#667085;margin:1rem 0 .55rem;padding-top:.8rem;border-top:1px solid #e5e7eb}
.dimgs{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:.6rem;margin-bottom:.6rem}
.dimgs a{display:block;border:1px solid #dee2e6;border-radius:10px;overflow:hidden;background:#fff}.dimgs img{width:100%;height:120px;object-fit:cover;display:block}.dimgs span{display:block;text-align:center;font-size:.75rem;padding:.35rem;color:#344054;background:#f4f6fb}
.acts{display:flex;flex-wrap:wrap;gap:.4rem}.acts .btn{width:auto}`;
    document.head.append(st);
    const e = document.createElement('div'); e.id = 'ldr'; e.setAttribute('role', 'progressbar'); e.setAttribute('aria-hidden', 'true');
    document.body.append(e); this.el = e;
  },
  upd() { if (this.el) this.el.classList.toggle('on', this.n > 0); }
};
const ld = () => { LDR.init(); LDR.n++; LDR.upd(); let ok = 0; return () => { if (ok) return; ok = 1; LDR.n = Math.max(0, LDR.n - 1); LDR.upd(); }; };
addEventListener('pageshow', () => { LDR.n = 0; LDR.upd(); });

const LB = { val1: 'Aprovar', val0: 'Rejeitar', pval1: 'Aprovar', pval0: 'Rejeitar', bloquear: 'Bloquear', excluir: 'Excluir', csv: 'Exportar Excel', deltur: 'Eliminar turma', regras: 'Editar regras', delc: 'Remover', revogar: 'Revogar' };
const B = (a, id, l, cls = '', x = '') => {
  let t = l.replace(/<[^>]*>/g, '').trim();
  if (!t) { t = ['estado', 'togprod', 'togcup', 'togcamp'].includes(a) ? (/data-s="(?:1|ativa)"/.test(x) ? 'Ativar' : 'Desativar') : a == 'pausar' ? (l.includes('play-line') ? 'Retomar' : 'Pausar') : (LB[a] || 'Ação'); l += ' ' + t; }
  return `<button class="btn s ${cls}" data-a="${a}" data-id="${esc(id)}" ${x} title="${esc(t)}">${l}</button>`;
};
const tab = (h, rows) => `<div class="tb"><table><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr>${rows.join('') || `<tr><td colspan="${h.length}">Nada por enquanto</td></tr>`}</table></div>`;

async function api(u, m = 'GET', b, o = {}) {
  const end = ld(o.soft), ac = new AbortController(), tm = setTimeout(() => ac.abort(), o.timeout || 45000);
  try {
    let r;
    try { r = await fetch(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined, signal: ac.signal, credentials: 'same-origin' }); }
    catch (e) { throw new Error(e && e.name === 'AbortError' ? 'O servidor demorou a responder. Tente novamente.' : 'Sem ligação ao servidor. Verifique a internet.'); }
    if (r.status === 401) { location.href = 'auth.html'; throw new Error('Sessão expirada'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erro || 'Erro ' + r.status);
    return d;
  } finally { clearTimeout(tm); end(); }
}
const g = (u, o) => api(u, 'GET', undefined, o).catch(e => { console.error(u, e); return []; });
function msg(t) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; e.style.bottom = (20 + document.querySelectorAll('.toast').length * 52) + 'px'; document.body.append(e); setTimeout(() => e.remove(), 3500); }


async function up(file, max = 1000, q = .7) {
  if (!file) return '';
  if (file.type && !/^image\//.test(file.type)) throw new Error('Escolha um ficheiro de imagem.');
  const end = ld(), ac = new AbortController(), tm = setTimeout(() => ac.abort(), 60000);
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => j(new Error('Imagem inválida')); i.src = url; }).finally(() => URL.revokeObjectURL(url));
    const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const p = new URLSearchParams(); p.append('image', c.toDataURL('image/jpeg', q).split(',')[1]); p.append('mimeType', 'image/jpeg'); p.append('name', `${Date.now()}.jpg`);
    let d;
    try { d = await fetch(API_IMG, { method: 'POST', body: p, signal: ac.signal }).then(r => r.json()); }
    catch (e) { throw new Error(e && e.name === 'AbortError' ? 'O envio da imagem demorou demasiado.' : 'Falha no envio da imagem. Verifique a internet.'); }
    const u = d && (d.url || d.link || d.fileUrl || (d.data && d.data.url));
    if (!u) { console.error('Resposta da API de imagens', d); throw new Error('Falha no upload da imagem'); }
    return u;
  } finally { clearTimeout(tm); end(); }
}


function modal(html, cls = '') {
  const o = document.createElement('div'); o.className = 'ov'; o.innerHTML = `<div class="md ${cls}"><button class="mx" type="button" aria-label="Fechar">&times;</button>${html}</div>`;
  o.onclick = e => { if (e.target === o) o.remove(); };
  o.querySelector('.mx').onclick = () => o.remove();
  document.body.append(o); o.close = () => o.remove();
  const f = o.querySelector('input:not([type=file]),textarea,select'); if (f) setTimeout(() => { try { f.focus({ preventScroll: true }); } catch (e) { } }, 50);
  return o;
}
function form(title, fs, ok, label = 'Confirmar') {
  const el = modal(`<h3>${title}</h3>` + fs.map(f => `<div id="w_${f.id}"><label for="f_${f.id}">${f.l}</label>` + (f.t == 'textarea' ? `<textarea id="f_${f.id}" rows="4">${esc(f.v)}</textarea>` :
    f.t == 'select' ? `<select id="f_${f.id}">${f.o.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(f.v ?? '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>` :
    `<input id="f_${f.id}" type="${f.t || 'text'}" ${f.t == 'file' ? 'accept="image/*"' : `value="${esc(f.v)}"`}>`) + '</div>').join('') + `<div class="er" id="fe"></div><button class="btn" id="fb">${label}</button>`);
  const fb = el.querySelector('#fb');
  fb.onclick = async () => {
    if (fb.disabled) return; fb.disabled = true; fb.textContent = 'Aguarde...'; el.querySelector('#fe').textContent = '';
    try { const v = {}; for (const f of fs) { const i = el.querySelector('#f_' + f.id); v[f.id] = f.t == 'file' ? (i.files[0] ? await up(i.files[0]) : (f.v || '')) : i.value; }
      await ok(v); el.close(); } catch (e) { console.error(e); el.querySelector('#fe').textContent = e.message || 'Erro'; fb.disabled = false; fb.textContent = label; }
  };
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'file') { e.preventDefault(); fb.click(); } });
  return el;
}
function ver(titulo, html, cls = '') { return modal(`<h3>${esc(titulo)}</h3>${html}`, cls); }

const idb = { db: null, open() { return this.db || (this.db = new Promise((r, j) => { const q = indexedDB.open('cm', 1); q.onupgradeneeded = () => q.result.createObjectStore('m'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); })); },
  async get(k) { try { const d = await this.open(); return await new Promise(r => { const q = d.transaction('m').objectStore('m').get(k); q.onsuccess = () => r(q.result || []); q.onerror = () => r([]); }); } catch (e) { return []; } },
  async set(k, v) { try { const d = await this.open(); return await new Promise(r => { const t = d.transaction('m', 'readwrite'); t.objectStore('m').put(v, k); t.oncomplete = () => r(); t.onerror = () => r(); }); } catch (e) { } } };

const TIT = { SUPERADMIN: 'PAINEL DA DIREÇÃO GERAL', COO: 'PAINEL DO COORDENADOR', FIN: 'PAINEL DO OPERADOR FINANCEIRO', FOR: 'PAINEL DO FORMADOR', SEC: 'PAINEL DA SECRETARIA', MKT: 'PAINEL DE MARKETING', ALU: 'PAINEL DO FORMANDO' };
const D = ['dash', 'Visão geral', 'dashboard-line'], PF = ['perfil', 'Meu perfil', 'user-settings-line'];
const MENU = {
  SUPERADMIN: [D, ['g', 'Funcionários', 'team-line', [['recrutar', 'Recrutar', 'user-add-line'], ['coo', 'Coordenadores', 'user-star-line'], ['todos', 'Ver todos', 'list-check-2']]],
    ['alunos', 'Alunos', 'graduation-cap-line'], ['cursos', 'Cursos e preços', 'book-open-line'], ['turmas', 'Turmas', 'group-line'], ['inscricoes', 'Inscrições', 'file-list-3-line'], ['pagamentos', 'Pagamentos', 'bank-card-line'], ['carteiras', 'Carteiras', 'wallet-3-line']],
  COO: [D, ['cursos', 'Meus cursos', 'book-open-line'], ['turmas', 'Turmas', 'group-line'], ['inscricoes', 'Inscrições', 'file-list-3-line'], ['formadores', 'Formadores', 'user-add-line'], PF],
  FIN: [D, ['cursos', 'Preços dos cursos', 'price-tag-3-line'], ['pagamentos', 'Pagamentos', 'bank-card-line'], ['carteiras', 'Carteiras', 'wallet-3-line'], PF],
  SEC: [D, ['alunos', 'Alunos', 'graduation-cap-line'], PF], FOR: [D, ['turmas', 'Minhas turmas', 'group-line'], PF],
  MKT: [D, ['explorar', 'Cursos', 'book-open-line'], PF], ALU: [D, ['explorar', 'Explorar cursos', 'compass-3-line'], ['minhas', 'Minhas inscrições', 'file-list-3-line'], ['turmas', 'Minhas turmas', 'group-line'], PF]
};
const V = {};
V.dash = async () => {
  const [us, cs, ins, ts] = await Promise.all([['SUPERADMIN', 'SEC'].includes(R) ? g('/api/usuarios') : [], g(['ALU', 'MKT'].includes(R) ? '/api/cursos' : '/api/cursos/todos'), g('/api/inscricoes'), g('/api/turmas')]);
  const an = ins.flatMap(i => i.pagamentos || []).filter(p => p.status == 'EM_ANALISE').length;
  const k = R == 'SUPERADMIN' ? [['Alunos', us.filter(u => u.codigo == 'ALU').length], ['Aguardam aprovação', us.filter(u => u.status == 'inativo').length], ['Convites pendentes', us.filter(u => u.status == 'convidado').length], ['Cursos', cs.length], ['Inscrições', ins.length], ['Pagamentos em análise', an], ['Turmas', ts.length]]
    : R == 'SEC' ? [['Alunos', us.length], ['Aguardam aprovação', us.filter(u => u.status == 'inativo').length]] : R == 'FIN' ? [['Cursos', cs.length], ['Pagamentos em análise', an]] : R == 'MKT' ? [['Cursos ativos', cs.length]]
    : [['Cursos', cs.length], ['Inscrições', ins.length], ['Turmas', ts.length], ...(an ? [['Pagamentos em análise', an]] : [])];
  let bn = ''; if (R == 'ALU' && U.status != 'ativo') bn += `<div class="bn">${ic('time-line')} Perfil inativo: complete o seu perfil e aguarde a aprovação da secretaria para se inscrever.</div>`;
  if (R != 'SUPERADMIN' && !P.completo) bn += `<div class="bn">${ic('error-warning-line')} Complete o seu perfil (BI frente e verso, foto e dados pessoais). ${B('go', 'perfil', 'Completar')}</div>`;
  const has = v => (MENU[R] || []).some(m => m[0] == v || (m[3] || []).some(s => s[0] == v));
  const lk = { 'Alunos': 'alunos', 'Aguardam aprovação': 'alunos', 'Convites pendentes': 'todos', 'Cursos': ['ALU', 'MKT'].includes(R) ? 'explorar' : 'cursos', 'Cursos ativos': 'explorar', 'Inscrições': R == 'ALU' ? 'minhas' : 'inscricoes', 'Pagamentos em análise': 'pagamentos', 'Turmas': 'turmas' };
  return `<h1>Olá, ${esc(U.nome)}</h1>${bn}<div class="kp">${k.map(x => { const v = lk[x[0]]; return `<div${v && has(v) ? ` data-a="go" data-id="${v}" title="Abrir"` : ''}><b>${x[1]}</b><span>${x[0]}</span></div>`; }).join('')}</div>`;
};
V.perfil = async () => {
  const f = Object.entries(P).filter(([k]) => k != 'completo');
  return `<h1>Meu perfil</h1><div class="pn"><p class="mu">${P.completo ? 'Perfil completo' : 'Perfil incompleto'}</p>${f.map(([k, v]) => `<p><b>${esc(k.replace(/_/g, ' '))}:</b> ${/^https?:/.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener">ver imagem</a>` : esc(v)}</p>`).join('')}<br>${B('perfil', 0, ic('edit-line') + ' Editar perfil')}</div>`;
};
const num0 = v => Number(v) > 0;
V.explorar = async () => `<h1>Cursos</h1><div class="cg">${(await api('/api/cursos')).map(c => `<div class="pn">${c.imagem ? `<img src="${esc(c.imagem)}" alt="" style="width:100%;height:140px;object-fit:cover;border-radius:10px;margin-bottom:.6rem">` : `<div class="cph" style="width:100%;height:140px;margin-bottom:.6rem;font-size:2rem">${ic('image-line')}</div>`}<h3>${esc(c.nome)}</h3><p class="mu">${esc((c.descricao || '').slice(0, 110))}</p>
  <p style="margin:.5rem 0"><b>${money(c.preco)}</b> em ${c.prestacoes}x<br><span class="mu">Inscrição: ${num0(c.preco_inscricao) ? money(c.preco_inscricao) : 'Grátis'} · Certificado: ${money(c.preco_certificado)} · ${c.carga_horaria || '-'}h</span></p>${R == 'ALU' ? B('inscrever', c.id, ic('add-circle-line') + ' Fazer inscrição') : ''}</div>`).join('') || '<p>Sem cursos ativos.</p>'}</div>`;
V.minhas = async () => {
  const l = await api('/api/inscricoes');
  return `<h1>Minhas inscrições</h1>` + (l.map(i => { const prox = i.pagamentos.findIndex(p => p.status != 'PAGO'), med = (i.desempenho || {}).media;
    return `<div class="pn"><h3>${esc(i.curso)}</h3><p class="mu">${i.pausado ? 'Pausado · ' : ''}${i.turma_id ? 'Turma atribuída' : 'A aguardar turma'}${med != null ? ' · Média: ' + med : ''}</p>
    ${tab(['Pagamento', 'Valor', 'Estado', ''], i.pagamentos.map((p, n) => `<tr><td>${p.tipo == 'prestacao' ? 'Prestação ' + p.n_prestacao : p.tipo == 'inscricao' ? 'Inscrição' : 'Certificado'}</td><td>${money(p.valor)}</td><td>${tag(p.status)}</td><td>${n == prox && ['PENDENTE', 'REJEITADO'].includes(p.status) ? B('pagar', i.id, ic('secure-payment-line') + ' Pagar') : p.comprovativo ? `<a href="${esc(p.comprovativo)}" target="_blank" rel="noopener">comprovativo</a>` : ''}</td></tr>`))}
    ${i.certificado && i.certificado.link && i.certificado.estado != 'revogado' ? `<a class="btn s o" href="${esc(i.certificado.link)}" target="_blank" rel="noopener">${ic('award-line')} Ver certificado</a>${B('qr', i.certificado.numero || '', ic('qr-code-line') + ' QR / validar')}` : ''}</div>`; }).join('') || '<p>Ainda não tem inscrições.</p>');
};
V.carteiras = async () => {
  const l = await api('/api/carteiras'), can = ['FIN', 'SUPERADMIN'].includes(R);
  return `<h1>Carteiras</h1>${can ? `<p>${B('novacart', 0, ic('add-line') + ' Nova carteira')}</p>` : ''}` + tab(['Banco', 'Número', 'Titular', 'Estado', 'Saldo total', 'Pendente', ''], l.map(c => `<tr><td>${esc(c.banco).toUpperCase()}</td><td>${esc(c.numero)}</td><td>${esc(c.titular)}</td><td>${tag(c.status)}</td><td>${money(c.saldo_total)}</td><td>${money(c.saldo_pendente)}</td><td>${R == 'SUPERADMIN' && c.status != 'aprovada' ? B('aprcart', c.id, 'Aprovar') : ''}</td></tr>`));
};
let CURSOS = [];
(() => { const st = document.createElement('style'); st.textContent = `.cth{width:64px;height:44px;object-fit:cover;border-radius:8px;display:block;background:#eef2f7}.cph{display:grid;place-items:center;width:64px;height:44px;border-radius:8px;background:#eef2f7;color:#98a2b3;font-size:1.3rem}.cv-img{width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin-bottom:.8rem;background:#eef2f7;display:block}`; document.head.append(st); })();
const cursoImg = c => /^https?:/.test(c.imagem || '') ? `<img class="cth" src="${esc(c.imagem)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : `<span class="cph">${ic('image-line')}</span>`;
V.cursos = async () => {
  const l = await api('/api/cursos/todos'), mk = ['COO', 'SUPERADMIN'].includes(R), fin = ['FIN', 'SUPERADMIN'].includes(R); CURSOS = l;
  return `<h1>Cursos</h1>${mk ? `<p>${B('novocurso', 0, ic('add-line') + ' Novo curso')}</p>` : ''}` + tab(['Imagem', 'Curso', 'Preço', 'Inscrição', 'Certificado', 'Parcelas', 'Estado', 'Ações'], l.map(c => `<tr><td>${cursoImg(c)}</td><td>${esc(c.nome)}</td><td>${c.preco == null ? '-' : money(c.preco)}</td><td>${c.preco_inscricao == null ? '-' : money(c.preco_inscricao)}</td><td>${c.preco_certificado == null ? '-' : money(c.preco_certificado)}</td><td>${c.prestacoes}</td><td>${tag(c.status == 'ativo' ? 'ativo' : 'pendente')}</td><td>${B('vcurso', c.id, ic('eye-line') + ' Ver dados')}${mk ? B('ecurso', c.id, ic('edit-line') + ' Editar') : ''}${fin ? B('preco', c.id, ic('price-tag-3-line') + ' Definir preço') : ''}</td></tr>`));
};
V.recrutar = async () => { setTimeout(() => ACT.recrutar(), 0); return `<h1>Recrutar funcionário</h1><p class="mu">Preencha o formulário para enviar o convite.</p>${B('recrutar', 0, ic('user-add-line') + ' Abrir formulário')}`; };
V.formadores = async () => `<h1>Formadores</h1><p>${B('recrutar', 0, ic('user-add-line') + ' Recrutar formador')}</p>` + tab(['Nome', 'Email', 'Local', 'Estado', 'Dados'], (await api('/api/usuarios')).map(u => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td>${esc(u.local)}</td><td>${tag(u.status)}</td><td>${B('verdados', u.id, ic('shield-user-line') + ' Verificar dados')}</td></tr>`));
const listaUs = async (cod, t) => `<h1>${t}</h1>` + tab(['Nome', 'Email', 'Cargo', 'Área', 'Estado', 'Dados'], (await api('/api/usuarios' + (cod ? '?codigo=' + cod : ''))).map(u => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td><span class="tag">${u.codigo}</span></td><td>${esc(u.area)}</td><td>${tag(u.status)}</td><td>${B('verdados', u.id, ic('shield-user-line') + ' Verificar dados')}</td></tr>`));
V.coo = () => listaUs('COO', 'Coordenadores'); V.todos = () => listaUs('', 'Todos os utilizadores');
V.alunos = async () => `<h1>Alunos</h1>` + tab(['Nome', 'Email', 'Estado', 'Ações'], (await api('/api/usuarios?codigo=ALU')).map(u => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td>${tag(u.status)}</td><td>${B('verdados', u.id, ic('eye-line') + ' Verificar dados')}${u.status == 'inativo' ? B('conferir', u.id, ic('shield-check-line') + ' Conferir') : ''}${R != 'SEC' ? B('bloquear', u.id, ic('forbid-line') + ' Bloquear', 'r') : ''}${R == 'SUPERADMIN' ? B('excluir', u.id, ic('delete-bin-line'), 'r') : ''}</td></tr>`));
V.inscricoes = async () => {
  const l = await api('/api/inscricoes');
  return `<h1>Inscrições</h1>` + tab(['Aluno', 'Curso', 'Pagamentos', 'Turma', 'Ações'], l.map(i => { const pg = i.pagamentos.filter(p => p.status == 'PAGO').length;
    return `<tr><td>${esc(i.aluno)}</td><td>${esc(i.curso)}</td><td>${pg}/${i.pagamentos.length} pagos</td><td>${i.turma_id ? '#' + i.turma_id : '-'}${i.pausado ? ' (pausado)' : ''}</td><td>${B('ptur', i.id, ic('group-line') + ' Turma', '', `data-c="${i.curso_id}"`)}${B('pausar', i.id, ic(i.pausado ? 'play-line' : 'pause-line'))}${B('cert', i.id, ic('award-line') + ' Certificado')}${B('bloquear', i.aluno_id, ic('forbid-line'), 'r')}</td></tr>`; }));
};
V.turmas = async () => {
  const l = await api('/api/turmas'), ed = ['COO', 'SUPERADMIN'].includes(R);
  return `<h1>Turmas</h1>${ed ? `<p>${B('novaturma', 0, ic('add-line') + ' Nova turma')}</p>` : ''}` + tab(['Turma', 'Curso', 'Formador', 'Estado', 'Ações'], l.map(t => `<tr><td>${esc(t.nome)}</td><td>${esc(t.curso)}</td><td>${esc(t.formador || '-')}</td><td>${tag(t.status == 'ativa' ? 'ativo' : t.status == 'concluida' ? 'PAGO' : 'inativo')}</td><td>${B('sala', t.id, ic('door-open-line') + ' Entrar')}` +
    (ed ? B('atrfor', t.id, ic('user-shared-line') + ' Formador', '', `data-c="${t.coo_id}"`) + B('estado', t.id, ic('toggle-line'), '', `data-s="${t.status == 'ativa' ? 'inativa' : 'ativa'}"`) + B('csv', t.id, ic('file-excel-2-line')) + B('deltur', t.id, ic('delete-bin-line'), 'r') : '') +
    (R == 'FOR' ? B('estado', t.id, ic('flag-line') + ' Missão cumprida', '', 'data-s="concluida"') : '') + '</td></tr>'));
};
// ===== Sala virtual =====
async function sala(id) {
  const my = ++NAV; MAIN.innerHTML = '<p class="mu">A carregar...</p>';
  const [t, ins0] = await Promise.all([api('/api/turmas/' + id), g('/api/inscricoes')]); if (my !== NAV) return;
  const ed = ['FOR', 'COO', 'SUPERADMIN'].includes(R), ins = ins0.filter(i => i.turma_id == id);
  SALA = { t, ed, ins, tab: 'chat', desde: 0 };
  const tb = [['chat', 'Conversa'], ['aulas', 'Aulas'], ['materiais', 'Materiais'], ['exercicios', 'Exercícios'], ['exames', 'Exames'], ['notas', ed ? 'Alunos e notas' : 'Minhas notas']];
  MAIN.innerHTML = `<section><button class="btn l s" data-a="tabela">${ic('arrow-left-line')} Voltar</button><h1 style="margin-top:.6rem">${esc(t.nome)}</h1><p class="mu">${esc(t.regras || 'Sem regras definidas.')} ${ed ? B('regras', id, ic('edit-line')) : ''}</p>
  <div class="tabs">${tb.map(x => `<button data-a="stab" data-id="${x[0]}" class="${x[0] == 'chat' ? 'on' : ''}">${x[1]}</button>`).join('')}</div><div id="sb"></div></section>`;
  await salaTab('chat');
}
async function salaTab(k) {
  SALA.tab = k; document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.id == k)); const { t, ed, ins } = SALA, sb = $('sb'); if (!sb) return;
  if (k == 'chat') {
    sb.innerHTML = `<div class="chat"><div class="rf" id="rf" data-a="pull">${ic('refresh-line')} Atualizar mensagens</div><div class="ms" id="ms"></div><div class="cb2"><input id="mt" placeholder="Escreva uma mensagem" maxlength="1000"><button class="btn" data-a="enviar">${ic('send-plane-2-line')} Enviar</button></div></div>`;
    const ms = $('ms'); let y0 = null; ms.ontouchstart = e => { y0 = ms.scrollTop <= 0 ? e.touches[0].clientY : null; }; ms.ontouchend = e => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 80) pull(); y0 = null; };
    await draw(); pull(); return;
  }
  if (k == 'notas') {
    if (!ed) { const i = ins[0]; sb.innerHTML = i ? `<div class="pn"><p><b>Média:</b> ${(i.desempenho || {}).media ?? '-'}</p>${tab(['Atividade', 'Nota', 'Feedback'], (i.notas || []).map(n => `<tr><td>${esc(n.titulo)}</td><td>${n.nota ?? '-'}</td><td>${esc(n.feedback)}</td></tr>`))}</div>` : '<p class="mu">Sem inscrição nesta turma.</p>'; return; }
    sb.innerHTML = tab(['Aluno', 'Média', 'Entregas', ''], ins.map(i => `<tr><td>${esc(i.aluno)}</td><td>${(i.desempenho || {}).media ?? '-'}</td><td>${(i.notas || []).filter(n => n.resposta).length}</td><td>${B('entregas', i.id, ic('eye-line') + ' Ver')}${B('nota', i.id, ic('star-line') + ' Lançar nota')}</td></tr>`)); return;
  }
  const l = t[k] || [];
  sb.innerHTML = (ed ? `<p>${B('addc', k, ic('add-line') + ' Adicionar')}</p>` : '') + (l.map(x => `<div class="li"><span><b>${esc(x.titulo)}</b>${x.visivel ? '' : ' <span class="tag">oculto</span>'}<br><span class="mu">${esc((x.descricao || '').slice(0, 80))}</span></span><span>${B('abrir', x.id, ic('external-link-line') + ' Abrir', '', `data-k="${k}"`)}${ed ? B('env', x.id, ic('send-plane-line') + ' Enviar', '', `data-k="${k}"`) + B('delc', x.id, ic('delete-bin-line'), 'r', `data-k="${k}"`) : ''}</span></div>`).join('') || '<p class="mu">Sem conteúdos.</p>');
}
async function draw() {
  const ms = $('ms'); if (!ms) return; const l = await idb.get('t' + SALA.t.id); if (!$('ms')) return;
  ms.innerHTML = l.map(m => `<div class="bb ${m.uid == U.id ? 'me' : ''} ${m.tipo == 'conteudo' ? 'ct' : ''}" ${m.tipo == 'conteudo' ? `data-a="verref" data-id="${esc(m.id)}"` : ''}><small>${esc(m.nome)} · ${new Date(m.ts).toLocaleString('pt-PT', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</small>${m.tipo == 'conteudo' ? ic('attachment-2') + ' <b>' + esc((m.ref || {}).titulo) + '</b><br>' : ''}${esc(m.texto)}</div>`).join(''); ms.scrollTop = ms.scrollHeight;
}
let PULLING = false;
async function pull() {
  const rf = $('rf'); if (!rf || PULLING) return; PULLING = true; rf.classList.add('go');
  try { const id = SALA.t.id, l = await idb.get('t' + id), desde = l.length ? l[l.length - 1].ts : 0, n = await api(`/api/turmas/${id}/mensagens?desde=${desde}`, 'GET', undefined, { soft: true });
    if (n.length) { await idb.set('t' + id, l.concat(n)); await draw(); await api(`/api/turmas/${id}/ack`, 'POST', { ids: n.map(m => m.id) }, { soft: true }); } } catch (e) { console.error(e); msg(e.message); }
  rf.classList.remove('go'); PULLING = false;
}
function mediaForm(t) { return [...(t.exercicios || []), ...(t.exames || []), ...(t.trabalhos || []), ...(t.avaliacoes || [])].map(x => [x.id, x.titulo]); }
// ===== Ações =====
const done = async (f, ok = 'Feito') => { try { await f(); msg(ok); } catch (e) { console.error(e); msg(e.message); } };
const refresh = () => ir(CUR);
const PERFIL = [['celular', 'Celular'], ['bi_numero', 'Nº do BI'], ['data_nascimento', 'Data de nascimento', 'date'], ['naturalidade', 'Local de nascimento'], ['local', 'Local onde se encontra'], ['foto', 'Foto', 'file'], ['bi_frente', 'BI (frente)', 'file'], ['bi_verso', 'BI (verso)', 'file']];
const PALU = [['nome_mae', 'Nome da mãe'], ['nome_pai', 'Nome do pai'], ['endereco', 'Endereço'], ['escolaridade', 'Nível de escolaridade', 'select', ['Ensino Primário', 'Ensino Secundário Geral', 'Ensino Técnico', 'Licenciatura', 'Mestrado']], ['instituicao', 'Instituição onde estudou']];
const ACT = {
  go: d => ir(d.id), tabela: () => ir(CUR), stab: d => salaTab(d.id), pull,
  perfil: () => form('Editar perfil', [...PERFIL, ...(R == 'ALU' ? PALU : [])].map(f => ({ id: f[0], l: f[1], t: f[2] == 'select' ? 'select' : f[2], o: (f[3] || []).map(x => [x, x]), v: P[f[0]] || '' })), async v => { const r = await api('/api/perfil', 'PUT', { perfil: v }); P = v; P.completo = r.completo; await refresh(); }, 'Guardar'),
  inscrever: d => done(async () => { await api('/api/inscricoes', 'POST', { curso_id: +d.id }); await ir('minhas'); }, 'Inscrição criada'),
  pagar: async d => { const cs = await api('/api/carteiras'); if (!cs.length) return msg('Sem carteiras disponíveis');
    const el = form('Pagar', [{ id: 'carteira_id', l: 'Carteira para transferência', t: 'select', o: cs.map(c => [c.id, `${c.banco.toUpperCase()} · ${c.numero} · ${c.titular}`]) }, { id: 'comprovativo', l: 'Screenshot do comprovativo', t: 'file' }],
      async v => { if (!v.comprovativo) throw new Error('Anexe o comprovativo'); await api(`/api/inscricoes/${d.id}/pagar`, 'POST', v); await refresh(); }, 'Enviar comprovativo'); el.querySelector('h3').insertAdjacentHTML('afterend', '<p class="mu">Copie o número, faça a transferência e envie o screenshot.</p>'); },
  novacart: () => form('Nova carteira', [{ id: 'banco', l: 'Banco', t: 'select', o: [['mpesa', 'M-Pesa'], ['emola', 'e-Mola'], ['bci', 'BCI'], ['bim', 'BIM']] }, { id: 'numero', l: 'Número' }, { id: 'titular', l: 'Titular' }], async v => { await api('/api/carteiras', 'POST', v); await refresh(); }),
  aprcart: d => done(async () => { await api(`/api/carteiras/${d.id}/aprovar`, 'POST', { aprovar: true }); await refresh(); }),
  val1: d => done(async () => { await api(`/api/inscricoes/${d.id}/validar`, 'POST', { idx: +d.i, aprovar: true }); await refresh(); }, 'Aprovado'),
  val0: d => done(async () => { await api(`/api/inscricoes/${d.id}/validar`, 'POST', { idx: +d.i, aprovar: false }); await refresh(); }, 'Rejeitado'),
  novocurso: () => form('Novo curso', [{ id: 'nome', l: 'Nome' }, { id: 'descricao', l: 'Descrição', t: 'textarea' }, { id: 'carga_horaria', l: 'Carga horária (h)', t: 'number' }, { id: 'area', l: 'Área' }, { id: 'imagem', l: 'Imagem', t: 'file' }], async v => { await api('/api/cursos', 'POST', v); await refresh(); }),
  preco: d => form('Definir preço', [{ id: 'preco', l: 'Valor do curso (MZN)', t: 'number' }, { id: 'preco_inscricao', l: 'Inscrição (0 = grátis)', t: 'number', v: 0 }, { id: 'preco_certificado', l: 'Certificado', t: 'number', v: 0 }, { id: 'prestacoes', l: 'Nº de prestações', t: 'number', v: 1 }], async v => { await api(`/api/cursos/${d.id}/preco`, 'PUT', v); await refresh(); }),
  recrutar: async () => { const coos = R == 'SUPERADMIN' ? await api('/api/coordenadores') : [];
    const cargos = R == 'SUPERADMIN' ? [['COO', 'Coordenador (COO)'], ['FOR', 'Formador (FOR)'], ['FIN', 'Financeiro (FIN)'], ['SEC', 'Secretaria (SEC)'], ['MKT', 'Marketing (MKT)']] : [['FOR', 'Formador (FOR)']];
    const el = form('Recrutar', [{ id: 'nome', l: 'Nome' }, { id: 'email', l: 'Email', t: 'email' }, { id: 'codigo', l: 'Cargo', t: 'select', o: cargos }, { id: 'coo_id', l: 'Coordenação', t: 'select', o: coos.map(c => [c.id, c.nome]) }, { id: 'area', l: 'Área de educação (ex: Marketing digital)' }, { id: 'local', l: 'Localização' }, { id: 'telefone', l: 'Telefone' }], async v => { await api('/api/recrutar', 'POST', v); msg('Convite enviado'); }, 'Recrutar');
    const sync = () => { el.querySelector('#w_coo_id').style.display = R == 'SUPERADMIN' && el.querySelector('#f_codigo').value == 'FOR' ? '' : 'none'; }; el.querySelector('#f_codigo').onchange = sync; sync(); },
  kyc: async d => { const u = (await api('/api/usuarios?codigo=ALU')).find(x => x.id == d.id); if (!u) return msg('Aluno não encontrado'); const p = u.perfil || {}; ver(u.nome, Object.entries(p).map(([k, v]) => `<p><b>${esc(k.replace(/_/g, ' '))}:</b> ${/^https?:/.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener">ver imagem</a>` : esc(v)}</p>`).join('') || '<p>Nada por enquanto.</p>'); },
  aprovar: d => done(async () => { await api(`/api/usuarios/${d.id}/aprovar`, 'POST', {}); await refresh(); }, 'Aluno aprovado'),
  bloquear: d => form('Bloquear aluno', [{ id: 'motivo', l: 'Motivo do bloqueio', t: 'textarea' }], async v => { await api(`/api/usuarios/${d.id}/bloquear`, 'POST', v); await refresh(); }, 'Bloquear e notificar'),
  excluir: d => { if (confirm('Excluir este aluno?')) return done(async () => { await api('/api/usuarios/' + d.id, 'DELETE'); await refresh(); }); },
  ptur: async d => { const ts = (await api('/api/turmas')).filter(t => t.curso_id == d.c); if (!ts.length) return msg('Crie primeiro uma turma deste curso');
    form('Colocar em turma', [{ id: 'turma_id', l: 'Turma', t: 'select', o: ts.map(t => [t.id, t.nome]) }], async v => { await api(`/api/inscricoes/${d.id}/turma`, 'POST', v); await refresh(); }); },
  pausar: d => done(async () => { await api(`/api/inscricoes/${d.id}/pausar`, 'POST', {}); await refresh(); }),
  cert: d => form('Certificado', [{ id: 'link', l: 'Link do certificado' }], async v => { await api(`/api/inscricoes/${d.id}/certificado`, 'POST', v); await refresh(); }),
  novaturma: async () => { const cs = await api('/api/cursos/todos'); form('Nova turma', [{ id: 'nome', l: 'Nome da turma' }, { id: 'curso_id', l: 'Curso', t: 'select', o: cs.map(c => [c.id, c.nome]) }, { id: 'max_participantes', l: 'Máx. participantes', t: 'number' }], async v => { await api('/api/turmas', 'POST', v); await refresh(); }); },
  atrfor: async d => { const fs = (await api('/api/usuarios?codigo=FOR')).filter(f => f.ref == d.c);
    form('Atribuir formador', [{ id: 'for_id', l: 'Formador', t: 'select', o: [['', '— Desatribuir —'], ...fs.map(f => [f.id, f.nome])] }], async v => { await api(`/api/turmas/${d.id}/formador`, 'PUT', { for_id: v.for_id ? +v.for_id : null }); await refresh(); }); },
  estado: d => done(async () => { await api(`/api/turmas/${d.id}/estado`, 'PUT', { status: d.s }); await refresh(); }),
  csv: d => { const end = ld(); location.href = `/api/turmas/${d.id}/resultados.csv`; setTimeout(end, 1500); },
  deltur: d => { if (confirm('Eliminar turma?')) return done(async () => { await api('/api/turmas/' + d.id, 'DELETE'); await refresh(); }); },
  sala: d => sala(d.id),
  regras: d => form('Regras da sala', [{ id: 'regras', l: 'Regras', t: 'textarea', v: SALA.t.regras }], async v => { await api(`/api/turmas/${d.id}/regras`, 'PUT', v); await sala(d.id); }),
  enviar: async () => { const i = $('mt'); if (!i || !i.value.trim()) return; await done(async () => { await api(`/api/turmas/${SALA.t.id}/mensagens`, 'POST', { texto: i.value }); i.value = ''; await pull(); }, 'Enviada'); },
  addc: d => form('Adicionar', [{ id: 'titulo', l: 'Título' }, { id: 'descricao', l: 'Descrição', t: 'textarea' }, { id: 'link', l: 'Link (YouTube / Google Drive)' }, { id: 'visivel', l: 'Visível para os alunos', t: 'select', o: [['true', 'Sim'], ['false', 'Não']] }], async v => { await api(`/api/turmas/${SALA.t.id}/conteudo`, 'POST', { ...v, lista: d.id, visivel: v.visivel == 'true' }); await sala(SALA.t.id); }),
  delc: d => done(async () => { await api(`/api/turmas/${SALA.t.id}/conteudo/${d.k}/${d.id}`, 'DELETE'); await sala(SALA.t.id); }),
  abrir: d => { const x = (SALA.t[d.k] || []).find(c => c.id == d.id); if (x) abrirItem(x, d.k); },
  env: d => { const x = (SALA.t[d.k] || []).find(c => c.id == d.id); if (!x) return; return done(async () => { await api(`/api/turmas/${SALA.t.id}/mensagens`, 'POST', { tipo: 'conteudo', texto: d.k, ref: x }); await pull(); }, 'Enviado à turma'); },
  verref: async d => { const m = (await idb.get('t' + SALA.t.id)).find(x => x.id == d.id); if (m && m.ref) abrirItem(m.ref, 'msg'); },
  entregar: d => { const x = (SALA.t[d.k] || []).find(c => c.id == d.id), i = SALA.ins[0]; if (!x) return; if (!i) return msg('Sem inscrição');
    form('Submeter: ' + esc(x.titulo), [{ id: 'texto', l: 'Resposta (texto ou link)', t: 'textarea' }, { id: 'img', l: 'Imagem (opcional)', t: 'file' }], async v => { await api(`/api/inscricoes/${i.id}/entrega`, 'POST', { exercicio_id: x.id, titulo: x.titulo, resposta: (v.texto + ' ' + v.img).trim() }); await sala(SALA.t.id); }, 'Submeter'); },
  entregas: d => { const i = SALA.ins.find(x => x.id == d.id); if (!i) return; ver(i.aluno, (i.notas || []).filter(n => n.resposta).map(n => `<p><b>${esc(n.titulo)}</b> (${n.nota ?? 's/ nota'})<br>${esc(n.resposta).replace(/(https?:\/\/\S+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')}</p>`).join('') || '<p>Sem entregas.</p>'); },
  nota: d => { const o = mediaForm(SALA.t); if (!o.length) return msg('Crie primeiro exercícios');
    form('Lançar nota', [{ id: 'exercicio_id', l: 'Atividade', t: 'select', o }, { id: 'nota', l: 'Nota (0-20)', t: 'number' }, { id: 'feedback', l: 'Feedback', t: 'textarea' }], async v => { const x = o.find(a => a[0] == v.exercicio_id); await api(`/api/inscricoes/${d.id}/nota`, 'POST', { exercicio_id: +v.exercicio_id, titulo: x[1], nota: v.nota, feedback: v.feedback }); await sala(SALA.t.id); }); }
};
function abrirItem(x, k) {
  const el = modal(`<h3>${esc(x.titulo)}</h3><p style="white-space:pre-wrap">${esc(x.descricao)}</p>${x.link ? `<p><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.link)}</a></p>` : ''}<button class="btn l" id="cp">${ic('file-copy-line')} Copiar</button>` + (R == 'ALU' && ['exercicios', 'exames', 'trabalhos', 'avaliacoes'].includes(k) ? `<br><br>${B('entregar', x.id, 'Submeter resposta', '', `data-k="${k}"`)}` : ''));
  el.querySelector('#cp').onclick = () => { navigator.clipboard.writeText(`${x.titulo}\n${x.descricao}\n${x.link || ''}`).then(() => msg('Copiado')).catch(() => msg('Não foi possível copiar')); };
}
/* ===== eventos globais ===== */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || !ACT[b.dataset.a]) return;
  if (b.tagName === 'A') e.preventDefault();
  if (b.dataset.busy) return; b.dataset.busy = 1; if (b.tagName === 'BUTTON') b.disabled = true;
  if (b.dataset.a == 'entregar') { const o = b.closest('.ov'); if (o) o.remove(); }
  let p; try { p = ACT[b.dataset.a](b.dataset); } catch (x) { p = Promise.reject(x); }
  Promise.resolve(p).catch(x => { console.error(x); msg((x && x.message) || 'Erro'); }).finally(() => { delete b.dataset.busy; if (b.tagName === 'BUTTON') b.disabled = false; });
});
document.addEventListener('keydown', e => {
  if (e.key == 'Enter' && e.target.id == 'mt') ACT.enviar();
  if (e.key == 'Escape') { const o = [...document.querySelectorAll('.ov')].pop(); if (o) o.remove(); }
});
document.addEventListener('click', e => { const sd = $('sd'); if (innerWidth <= 860 && sd && sd.classList.contains('o') && !e.target.closest('.side') && !e.target.closest('#hb')) sd.classList.remove('o'); });

async function ir(v) {
  if (SITE && SITE.dirty && CUR === 'site' && v !== 'site') { if (!confirm('Tem alterações do site por guardar. Sair mesmo assim?')) return; SITE.dirty = false; }
  const my = ++NAV; CUR = v; MAIN.innerHTML = '<p class="mu">A carregar...</p>';
  document.querySelectorAll('.side a[data-v]').forEach(a => a.classList.toggle('on', a.dataset.v == v)); if (innerWidth <= 860) $('sd').classList.remove('o');
  try {
    if (!V[v]) throw new Error('Página não encontrada');
    const h = await V[v](); if (my !== NAV) return;
    MAIN.innerHTML = `<section id="s_${v}">${h}</section>`;
    const h1 = MAIN.querySelector('h1'); if (h1 && !MAIN.querySelector('.bc')) h1.insertAdjacentHTML('afterend', `<div class="bc">${esc(h1.textContent)}</div>`);
    if ($('sq')) $('sq').value = '';
    if (AFT[v]) AFT[v]();
  } catch (e) { console.error(e); if (my === NAV) MAIN.innerHTML = `<div class="bn">${ic('error-warning-line')} ${esc(e.message)} ${B('go', v, ic('refresh-line') + ' Tentar de novo')}</div>`; }
}
const filtrar = v => { v = String(v || '').toLowerCase().trim(); document.querySelectorAll('#m table tr').forEach(r => { if (r.querySelector('th')) return; r.hidden = !!v && !r.textContent.toLowerCase().includes(v); }); };
async function boot(admin) {
  const me = await api('/api/me'); U = me.user; if (!U) { location.href = 'auth.html'; return; } R = U.codigo;
  if (admin !== (R == 'SUPERADMIN')) { location.href = R == 'SUPERADMIN' ? 'admin.html' : 'painel.html'; return; }
  P = (await g('/api/perfil')).perfil || {};
  const menu = (MENU[R] || [D, PF]).map(m => m[3] ? `<a data-g="1">${ic(m[2])} ${m[1]} ${ic('arrow-down-s-line')}</a><div class="sub" hidden>${m[3].map(s => `<a data-v="${s[0]}">${ic(s[2])} ${s[1]}</a>`).join('')}</div>` : `<a data-v="${m[0]}">${ic(m[2])} ${m[1]}</a>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `<div class="top"><button id="hb" aria-label="Menu">${ic('menu-line')}</button><img src="logo.jpg" alt=""><b>${TIT[R] || ''}</b><form class="srch" onsubmit="return false"><input id="sq" type="search" placeholder="Pesquisar na tabela..." autocomplete="off"><button type="button" aria-label="Pesquisar">${ic('search-line')}</button></form><button class="btn l s" id="lo">${ic('logout-box-r-line')} Sair</button></div>
  <div class="side" id="sd"><h6>Principal</h6>${menu}<div class="sf">Sessão iniciada como:<b>${esc(U.nome)}</b></div></div><main id="m"></main>`);
  MAIN = $('m'); $('hb').onclick = () => $('sd').classList.toggle('o'); $('sq').oninput = e => filtrar(e.target.value);
  $('lo').onclick = async () => { $('lo').disabled = true; ld(); try { await fetch('/api/logout', { method: 'POST' }); } catch (e) { } location.href = 'auth.html'; };
  document.querySelectorAll('.side a[data-g]').forEach(a => a.onclick = () => { a.nextElementSibling.hidden = !a.nextElementSibling.hidden; });
  document.querySelectorAll('.side a[data-v]').forEach(a => a.onclick = () => ir(a.dataset.v));
  ir('dash');
}

MENU.SEC = [D, ['alunos', 'Conferência de alunos', 'shield-user-line'], ['inscricoes', 'Matrículas', 'file-list-3-line'], ['pedidos', 'Entregas da loja', 'truck-line'], ['tickets', 'Atendimento', 'customer-service-2-line'], PF];
MENU.MKT = [D, ['campanhas', 'Campanhas', 'megaphone-line'], ['leads', 'Leads', 'user-search-line'], ['comissoes', 'Resumo e comissão', 'percent-line'], ['produtos', 'Produtos', 'store-2-line'], ['cupons', 'Cupões', 'coupon-3-line'], ['pedidos', 'Pedidos', 'shopping-bag-3-line'], ['explorar', 'Cursos', 'book-open-line'], ['tickets', 'Suporte', 'customer-service-2-line'], PF];
MENU.ALU.splice(3, 0, ['loja', 'Loja', 'store-2-line']); MENU.ALU.splice(MENU.ALU.length - 1, 0, ['tickets', 'Suporte', 'customer-service-2-line']);
MENU.SUPERADMIN.push(['g2', 'Marketing e Loja', 'megaphone-line', [['campanhas', 'Campanhas', 'megaphone-line'], ['leads', 'Leads', 'user-search-line'], ['comissoes', 'Comissões', 'percent-line'], ['produtos', 'Produtos', 'store-2-line'], ['cupons', 'Cupões', 'coupon-3-line'], ['pedidos', 'Pedidos', 'shopping-bag-3-line']]], ['tickets', 'Suporte', 'customer-service-2-line'], ['auditoria', 'Auditoria', 'history-line']);
const st = s => tag(s), sel = (id, l, o) => ({ id, l, t: 'select', o });
const _insc = V.inscricoes;
V.inscricoes = async () => { let h = await _insc();
  if (R == 'SEC') h = h.replace(/<button[^>]*data-a="(?:ptur|pausar|cert|bloquear)"[^>]*>.*?<\/button>/g, '');
  else h = h.replace(/(<button[^>]*data-a="cert"[^>]*data-id="([^"]*)"[^>]*>.*?<\/button>)/g, (m, a, id) => a + B('revogar', id, ic('close-circle-line'), 'r')); return h; };
async function pagarForm(url, after) {
  const cs = await api('/api/carteiras'); if (!cs.length) return msg('Sem carteiras disponíveis');
  const el = form('Pagar', [sel('carteira_id', 'Carteira para transferência', cs.map(c => [c.id, `${c.banco.toUpperCase()} · ${c.numero} · ${c.titular}`])), { id: 'comprovativo', l: 'Screenshot do comprovativo', t: 'file' }],
    async v => { if (!v.comprovativo) throw new Error('Anexe o comprovativo'); await api(url, 'POST', v); await after(); }, 'Enviar comprovativo');
  el.querySelector('h3').insertAdjacentHTML('afterend', '<p class="mu">Copie o número, faça a transferência e envie o screenshot.</p>');
}
V.loja = async () => {
  const [ps, pe] = await Promise.all([api('/api/produtos'), api('/api/pedidos')]); PRODS = ps; const n = Object.values(CART).reduce((a, b) => a + b, 0);
  return `<h1>Loja</h1><p>${B('carrinho', 0, ic('shopping-cart-2-line') + ` Carrinho (${n})`)}</p><div class="cg">${ps.map(p => `<div class="pn">${p.imagem ? `<img src="${esc(p.imagem)}" alt="" style="width:100%;height:130px;object-fit:cover;border-radius:10px;margin-bottom:.6rem">` : ''}<h3>${esc(p.nome)}</h3><p class="mu">${esc(p.descricao)}</p><p style="margin:.5rem 0"><b>${money(p.preco)}</b> <span class="tag">${p.tipo}</span></p>${p.stock === 0 ? '<span class="tag REJEITADO">Esgotado</span>' : B('addcart', p.id, ic('add-line') + ' Adicionar')}</div>`).join('') || '<p>Sem produtos.</p>'}</div>
  <h3 style="margin-top:1.5rem">Meus pedidos</h3>` + tab(['Pedido', 'Itens', 'Total', 'Estado', ''], pe.map(o => `<tr><td>#${o.id}</td><td>${esc(o.itens.map(i => i.qtd + 'x ' + i.nome).join(', '))}</td><td>${money(o.total)}</td><td>${st(o.status)}</td><td>${['PENDENTE', 'REJEITADO'].includes(o.status) ? B('pagarped', o.id, ic('secure-payment-line') + ' Pagar') : ''}${(o.entregas || []).map(e => `<a class="btn s o" href="${esc(e.link)}" target="_blank" rel="noopener">${ic('download-2-line')} ${esc(e.nome)}</a>`).join('')}</td></tr>`));
};
V.pedidos = async () => {
  const l = await api('/api/pedidos');
  return `<h1>Pedidos da loja</h1>` + tab(['#', 'Cliente', 'Itens', 'Total', 'Estado', 'Ações'], l.map(o => `<tr><td>${o.id}</td><td>${esc(o.aluno)}</td><td>${esc(o.itens.map(i => i.qtd + 'x ' + i.nome + ' (' + i.tipo + ')').join(', '))}</td><td>${money(o.total)}</td><td>${st(o.status)}</td><td>${o.status == 'PAGO' ? B('pedst', o.id, ic('truck-line') + ' Entregue', '', 'data-s="ENTREGUE"') : ''}${['PAGO', 'ENTREGUE'].includes(o.status) && R != 'SEC' ? B('pedst', o.id, ic('arrow-go-back-line') + ' Devolução', 'r', 'data-s="DEVOLVIDO"') : ''}</td></tr>`));
};
V.pagamentos = async () => {
  const [l, pe] = await Promise.all([api('/api/inscricoes'), g('/api/pedidos')]), rows = [];
  l.forEach(i => i.pagamentos.forEach((p, n) => { if (p.status == 'EM_ANALISE') rows.push(`<tr><td>${esc(i.aluno)}</td><td>Curso: ${esc(i.curso)} (${p.tipo} ${p.n_prestacao || ''})</td><td>${money(p.valor)}</td><td><a href="${esc(p.comprovativo)}" target="_blank" rel="noopener">ver</a></td><td>${B('val1', i.id, ic('check-line'), '', `data-i="${n}"`)}${B('val0', i.id, ic('close-line'), 'r', `data-i="${n}"`)}</td></tr>`); }));
  (Array.isArray(pe) ? pe : []).filter(o => o.status == 'EM_ANALISE').forEach(o => rows.push(`<tr><td>${esc(o.aluno)}</td><td>Loja: pedido #${o.id}</td><td>${money(o.total)}</td><td><a href="${esc(o.comprovativo)}" target="_blank" rel="noopener">ver</a></td><td>${B('pval1', o.id, ic('check-line'))}${B('pval0', o.id, ic('close-line'), 'r')}</td></tr>`));
  return `<h1>Comprovativos em análise</h1>` + tab(['Cliente', 'Origem', 'Valor', 'Comprovativo', 'Decisão'], rows);
};
V.produtos = async () => `<h1>Produtos</h1><p>${B('novoprod', 0, ic('add-line') + ' Novo produto')}</p>` + tab(['Produto', 'Tipo', 'Preço', 'Stock', 'Estado', ''], (await api('/api/produtos/todos')).map(p => `<tr><td>${esc(p.nome)}</td><td>${p.tipo}</td><td>${money(p.preco)}</td><td>${p.stock ?? '∞'}</td><td>${st(p.ativo ? 'ativo' : 'inativo')}</td><td>${B('togprod', p.id, ic('toggle-line'), '', `data-s="${p.ativo ? '' : '1'}"`)}${B('stockprod', p.id, ic('stack-line') + ' Stock')}</td></tr>`));
V.cupons = async () => `<h1>Cupões</h1><p>${B('novocupom', 0, ic('add-line') + ' Novo cupão')}</p>` + tab(['Código', 'Desconto', 'Estado', ''], (await api('/api/cupons')).map(c => `<tr><td>${esc(c.codigo)}</td><td>${c.percentagem}%</td><td>${st(c.ativo ? 'ativo' : 'inativo')}</td><td>${B('togcup', c.id, ic('toggle-line'), '', `data-s="${c.ativo ? '' : '1'}"`)}</td></tr>`));
V.campanhas = async () => `<h1>Campanhas</h1><p>${B('novacamp', 0, ic('add-line') + ' Nova campanha')}</p>` + tab(['Campanha', 'Canal', 'Código', 'Link de captação', 'Estado', ''], (await api('/api/campanhas')).map(c => `<tr><td>${esc(c.nome)}</td><td>${esc(c.canal)}</td><td><b>${esc(c.codigo_ref)}</b></td><td>${B('copiar', location.origin + '/auth.html?ref=' + c.codigo_ref, ic('file-copy-line') + ' Copiar link')}</td><td>${st(c.ativa ? 'ativo' : 'inativo')}</td><td>${B('togcamp', c.id, ic('toggle-line'), '', `data-s="${c.ativa ? '' : '1'}"`)}</td></tr>`));
V.leads = async () => `<h1>Leads</h1><p>${B('novolead', 0, ic('add-line') + ' Novo lead')}</p>` + tab(['Nome', 'Contacto', 'Estado', 'Nota', ''], (await api('/api/leads')).map(l => `<tr><td>${esc(l.nome)}</td><td>${esc(l.contacto)}</td><td>${st(l.estado == 'CONVERTIDO' ? 'PAGO' : l.estado == 'PERDIDO' ? 'REJEITADO' : 'pendente')} ${l.estado}</td><td>${esc(l.nota)}</td><td>${B('estlead', l.id, ic('edit-line') + ' Estado')}</td></tr>`));
V.comissoes = async () => { const r = await api('/api/mkt/resumo');
  return `<h1>Resumo e comissão</h1><p class="mu">Comissão única de captação: ${r.percentagem}% da matrícula confirmada. O pagamento exige conferência e autorização.</p><div class="kp"><div><b>${money(r.total)}</b><span>Comissão elegível</span></div></div>` + tab(['Campanha', 'Código', 'Leads', 'Convertidos', 'Matrículas', 'Comissão'], r.campanhas.map(c => `<tr><td>${esc(c.nome)}</td><td>${esc(c.codigo_ref)}</td><td>${c.leads}</td><td>${c.convertidos}</td><td>${c.matriculas}</td><td>${money(c.comissao)}</td></tr>`)); };
V.tickets = async () => { const adm = ['SEC', 'SUPERADMIN'].includes(R);
  return `<h1>${adm ? 'Atendimento' : 'Suporte'}</h1><p>${B('novotk', 0, ic('add-line') + ' Novo pedido')}</p>` + tab(['Assunto', 'Autor', 'Mensagem', 'Estado', 'Resposta', ''], (await api('/api/tickets')).map(t => `<tr><td>${esc(t.assunto)}</td><td>${esc(t.autor)}</td><td style="white-space:normal;min-width:200px">${esc(t.mensagem)}</td><td>${st(t.status == 'aberto' ? 'pendente' : 'PAGO')}</td><td style="white-space:normal;min-width:200px">${esc(t.resposta)}</td><td>${adm && t.status == 'aberto' ? B('respostk', t.id, ic('reply-line') + ' Responder') : ''}</td></tr>`)); };
V.auditoria = async () => `<h1>Auditoria</h1>` + tab(['Data', 'Utilizador', 'Ação', 'Detalhe'], (await api('/api/auditoria')).map(a => `<tr><td>${new Date(a.createdAt).toLocaleString('pt-PT')}</td><td>${esc(a.autor || a.user_id)}</td><td>${esc(a.acao)}</td><td>${esc(a.detalhe)}</td></tr>`));
const T = (f, ok) => done(async () => { await f(); await refresh(); }, ok);
Object.assign(ACT, {
  conferir: d => form('Conferir dados do aluno', [sel('ok', 'Decisão', [['1', 'Dados conferidos: aprovar'], ['0', 'Devolver para correção']]), { id: 'motivo', l: 'O que deve ser corrigido (se devolver)', t: 'textarea' }], async v => { await api(`/api/usuarios/${d.id}/conferir`, 'POST', { ok: v.ok == '1', motivo: v.motivo }); await refresh(); }),
  revogar: d => form('Revogar certificado', [{ id: 'motivo', l: 'Motivo', t: 'textarea' }], async v => { await api(`/api/inscricoes/${d.id}/revogar`, 'POST', v); await refresh(); }, 'Revogar'),
  qr: d => { if (!d.id) return; const u = location.origin + '/validar.html?n=' + encodeURIComponent(d.id);
    ver('Certificado ' + d.id, `<div id="qrb" style="display:grid;place-items:center;margin:1rem 0"></div><p class="mu" style="word-break:break-all">${esc(u)}</p>`);
    const go = () => { try { new QRCode($('qrb'), { text: u, width: 180, height: 180 }); } catch (e) { msg('Não foi possível gerar o QR.'); } };
    if (window.QRCode) go(); else { const end = ld(), s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; s.onload = () => { end(); go(); }; s.onerror = () => { end(); msg('Sem ligação para gerar o QR.'); }; document.head.append(s); } },
  addcart: d => { CART[d.id] = (CART[d.id] || 0) + 1; msg('Adicionado'); return refresh(); },
  carrinho: d => { const ks = Object.keys(CART); if (!ks.length) return msg('Carrinho vazio');
    const el = form('Carrinho', [{ id: 'cupom', l: 'Cupão de desconto (opcional)' }], async v => { await api('/api/pedidos', 'POST', { itens: ks.map(k => ({ id: +k, qtd: CART[k] })), cupom: v.cupom || undefined }); CART = {}; await refresh(); }, 'Finalizar pedido');
    el.querySelector('h3').insertAdjacentHTML('afterend', ks.map(k => { const p = PRODS.find(x => x.id == k) || {}; return `<p>${CART[k]}x ${esc(p.nome)} — ${money((p.preco || 0) * CART[k])}</p>`; }).join('') + `<p><a href="#" data-a="limpar">Esvaziar carrinho</a></p>`); },
  limpar: () => { CART = {}; document.querySelectorAll('.ov').forEach(o => o.remove()); return refresh(); },
  pagarped: d => pagarForm(`/api/pedidos/${d.id}/pagar`, refresh),
  pval1: d => T(() => api(`/api/pedidos/${d.id}/validar`, 'POST', { aprovar: true }), 'Aprovado'),
  pval0: d => T(() => api(`/api/pedidos/${d.id}/validar`, 'POST', { aprovar: false }), 'Rejeitado'),
  pedst: d => T(() => api(`/api/pedidos/${d.id}/estado`, 'POST', { status: d.s })),
  novoprod: () => form('Novo produto', [{ id: 'nome', l: 'Nome' }, { id: 'descricao', l: 'Descrição', t: 'textarea' }, sel('tipo', 'Tipo', [['digital', 'Digital (entrega por link)'], ['fisico', 'Físico']]), { id: 'preco', l: 'Preço (MZN)', t: 'number' }, { id: 'stock', l: 'Stock (vazio = ilimitado)', t: 'number' }, { id: 'link_digital', l: 'Link de entrega (digital)' }, { id: 'imagem', l: 'Imagem', t: 'file' }], async v => { await api('/api/produtos', 'POST', v); await refresh(); }),
  togprod: d => T(() => api('/api/produtos/' + d.id, 'PUT', { ativo: !!d.s })),
  stockprod: d => form('Stock', [{ id: 'stock', l: 'Quantidade (vazio = ilimitado)', t: 'number' }], async v => { await api('/api/produtos/' + d.id, 'PUT', v); await refresh(); }),
  novocupom: () => form('Novo cupão', [{ id: 'codigo', l: 'Código' }, { id: 'percentagem', l: 'Desconto (%)', t: 'number' }], async v => { await api('/api/cupons', 'POST', v); await refresh(); }),
  togcup: d => T(() => api('/api/cupons/' + d.id, 'PUT', { ativo: !!d.s })),
  novacamp: () => form('Nova campanha', [{ id: 'nome', l: 'Nome' }, sel('canal', 'Canal', [['Facebook', 'Facebook'], ['WhatsApp', 'WhatsApp'], ['Presencial', 'Presencial'], ['Rádio', 'Rádio'], ['Outro', 'Outro']])], async v => { await api('/api/campanhas', 'POST', v); await refresh(); }),
  togcamp: d => T(() => api('/api/campanhas/' + d.id, 'PUT', { ativa: !!d.s })),
  copiar: d => navigator.clipboard.writeText(d.id).then(() => msg('Link copiado')).catch(() => msg('Não foi possível copiar')),
  novolead: async () => { const [cm, cs] = await Promise.all([api('/api/campanhas'), api('/api/cursos')]);
    form('Novo lead', [{ id: 'nome', l: 'Nome' }, { id: 'contacto', l: 'Contacto (telefone/email)' }, sel('campanha_id', 'Campanha', [['', '—'], ...cm.map(c => [c.id, c.nome])]), sel('curso_id', 'Curso de interesse', [['', '—'], ...cs.map(c => [c.id, c.nome])]), { id: 'nota', l: 'Nota', t: 'textarea' }], async v => { await api('/api/leads', 'POST', v); await refresh(); }); },
  estlead: d => form('Estado do lead', [sel('estado', 'Estado', ['NOVO', 'CONTACTADO', 'CONVERTIDO', 'PERDIDO'].map(x => [x, x])), { id: 'nota', l: 'Nota', t: 'textarea' }], async v => { await api('/api/leads/' + d.id, 'PUT', v); await refresh(); }),
  novotk: () => form('Novo pedido de suporte', [{ id: 'assunto', l: 'Assunto' }, { id: 'mensagem', l: 'Mensagem', t: 'textarea' }], async v => { await api('/api/tickets', 'POST', v); await refresh(); }, 'Enviar'),
  respostk: d => form('Responder', [{ id: 'resposta', l: 'Resposta', t: 'textarea' }], async v => { await api(`/api/tickets/${d.id}/responder`, 'POST', v); await refresh(); }, 'Enviar resposta')
});

// ===== Emissão de certificados =====
MENU.COO.splice(4, 0, ['certificados', 'Certificados', 'award-line']);
MENU.SUPERADMIN.splice(6, 0, ['certificados', 'Certificados', 'award-line']);
V.certificados = async () => {
  const l = await api('/api/inscricoes'), est = i => { const c = i.certificado || {}, p = i.pagamentos.find(x => x.tipo == 'certificado');
    if (c.numero) return c.estado == 'revogado' ? 'revogado' : 'emitido'; return p && p.status != 'PAGO' ? 'aguarda pagamento' : 'pronto'; };
  const ord = { pronto: 0, 'aguarda pagamento': 1, emitido: 2, revogado: 3 };
  return `<h1>Certificados</h1><p class="mu">Anexe o link ou a imagem do certificado depois de o pagamento ser aprovado pelo financeiro. O aluno é avisado por email e o certificado fica com número e QR de validação.</p>` +
    tab(['Aluno', 'Curso', 'Média', 'Pag. certificado', 'Estado', 'Nº', 'Ações'], l.sort((a, b) => ord[est(a)] - ord[est(b)]).map(i => { const e = est(i), c = i.certificado || {}, p = i.pagamentos.find(x => x.tipo == 'certificado');
      return `<tr><td>${esc(i.aluno)}</td><td>${esc(i.curso)}</td><td>${(i.desempenho || {}).media ?? '-'}</td><td>${p ? tag(p.status) : 'Gratuito'}</td><td>${tag(e == 'emitido' ? 'PAGO' : e == 'pronto' ? 'ativo' : e == 'revogado' ? 'REJEITADO' : 'pendente')} ${e}</td><td>${esc(c.numero || '-')}</td><td>` +
        (e == 'pronto' ? B('cert', i.id, ic('award-line') + ' Emitir') : '') + (e == 'emitido' || e == 'revogado' ? (c.link ? `<a class="btn s l" href="${esc(c.link)}" target="_blank" rel="noopener">${ic('external-link-line')} Ver</a>` : '') + B('cert', i.id, ic('refresh-line') + ' Substituir') + B('qr', c.numero, ic('qr-code-line') + ' QR') : '') + (e == 'emitido' ? B('revogar', i.id, ic('close-circle-line') + ' Revogar', 'r') : '') + '</td></tr>'; }));
};
ACT.cert = d => form('Emitir certificado', [{ id: 'link', l: 'Link do certificado (Google Drive, etc.)' }, { id: 'imagem', l: 'ou anexe a imagem do certificado', t: 'file' }],
  async v => { v.link = (v.link || '').trim() || v.imagem; if (!v.link) throw new Error('Informe o link ou anexe a imagem'); await api(`/api/inscricoes/${d.id}/certificado`, 'POST', { link: v.link }); await refresh(); }, 'Emitir');


  const CARGO = { SUPERADMIN: 'Direção Geral', COO: 'Coordenador', FIN: 'Financeiro', FOR: 'Formador', SEC: 'Secretaria', MKT: 'Marketing', ALU: 'Formando' };
const LBL = { celular: 'Celular', bi_numero: 'Nº do BI', data_nascimento: 'Data de nascimento', naturalidade: 'Local de nascimento', local: 'Local onde se encontra', nome_mae: 'Nome da mãe', nome_pai: 'Nome do pai', endereco: 'Endereço', escolaridade: 'Escolaridade', instituicao: 'Instituição', foto: 'Foto', bi_frente: 'BI (frente)', bi_verso: 'BI (verso)' };
const IMGK = ['foto', 'bi_frente', 'bi_verso'];
let UVIEW = null;
const fechar = () => document.querySelectorAll('.ov').forEach(o => o.remove());
const dta = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleDateString('pt-PT'); };
function dadosHtml(u) {
  const p = u.perfil || {}, isImg = k => /^https?:/.test(String(p[k] || ''));
  const tx = Object.keys(p).filter(k => k != 'completo' && !IMGK.includes(k) && String(p[k] ?? '').trim()), fotos = IMGK.filter(isImg);
  const base = [['Cargo', CARGO[u.codigo] || u.codigo], ['Email', u.email], ['Telefone', u.telefone || p.celular], ['Área', u.area], ['Localização', u.local], ['Coordenação', u.coordenacao], ['Convidado por', u.convidado_por], ['Registado em', dta(u.criado)]];
  if (u.status == 'bloqueado' && u.motivo_bloqueio) base.push(['Motivo do bloqueio', u.motivo_bloqueio]);
  const li = (k, v) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
  return `<div class="uh">${isImg('foto') ? `<img class="uav" src="${esc(p.foto)}" alt="">` : `<span class="uav">${esc((u.nome || '?')[0].toUpperCase())}</span>`}<div><h4>${esc(u.nome)}</h4><p>${tag(u.status)} <span class="tag">${esc(u.codigo)}</span></p></div></div>
  <div class="dg">${base.filter(x => x[1]).map(x => li(x[0], x[1])).join('')}</div><h5 class="dh">Dados do perfil</h5>` +
    (tx.length || fotos.length ? `<div class="dg">${tx.map(k => li(LBL[k] || k.replace(/_/g, ' '), p[k])).join('')}</div>` + (fotos.length ? `<div class="dimgs">${fotos.map(k => `<a href="${esc(p[k])}" target="_blank" rel="noopener"><img src="${esc(p[k])}" alt="" loading="lazy" onerror="this.style.display='none'"><span>${LBL[k]}</span></a>`).join('')}</div>` : '') : `<div class="bn">${ic('information-line')} Este utilizador ainda não preencheu o perfil.</div>`);
}
Object.assign(ACT, {
  verdados: async d => {
    const u = await api('/api/usuarios/' + encodeURIComponent(d.id)); UVIEW = u;
    const pd = u.pode || {}, alu = u.codigo == 'ALU', b = [];
    if (pd.gerir) b.push(u.status == 'bloqueado' ? B('udesb', u.id, ic('lock-unlock-line') + ' Desbloquear') : B('ubloq', u.id, ic('forbid-line') + ' Bloquear', 'r'));
    if (pd.gerir && u.status == 'convidado') b.push(B('ureenv', u.id, ic('mail-send-line') + ' Reenviar convite'));
    if (['SUPERADMIN', 'SEC'].includes(R) && alu && u.status == 'inativo') b.push(B('uconf', u.id, ic('shield-check-line') + ' Conferir dados'));
    if (pd.excluir) b.push(B('uexcl', u.id, ic('delete-bin-line') + ' Excluir ' + (alu ? 'aluno' : 'funcionário'), 'r'));
    ver('Verificar dados', dadosHtml(u) + (b.length ? `<h5 class="dh">Decisões</h5><div class="acts">${b.join('')}</div>` : ''), 'wide');
  },
  kyc: d => ACT.verdados(d),
  bloquear: d => form(`Bloquear ${UVIEW && UVIEW.id == d.id ? esc(UVIEW.nome) : 'utilizador'}`, [{ id: 'motivo', l: 'Motivo do bloqueio (o utilizador é avisado por email)', t: 'textarea' }], async v => { await api(`/api/usuarios/${d.id}/bloquear`, 'POST', v); await refresh(); }, 'Bloquear e notificar'),
  ubloq: d => { fechar(); return ACT.bloquear(d); },
  udesb: d => done(async () => { await api(`/api/usuarios/${d.id}/desbloquear`, 'POST', {}); fechar(); await refresh(); }, 'Utilizador desbloqueado'),
  ureenv: d => done(async () => { await api(`/api/usuarios/${d.id}/reenviar-convite`, 'POST', {}); }, 'Convite reenviado por email'),
  uconf: d => { fechar(); return ACT.conferir(d); },
  uexcl: d => {
    const u = UVIEW && UVIEW.id == d.id ? UVIEW : { nome: 'este utilizador', codigo: '' }, alu = u.codigo == 'ALU'; fechar();
    const el = form(alu ? 'Excluir aluno' : 'Excluir funcionário', [], async () => { const r = await api('/api/usuarios/' + d.id, 'DELETE'); await refresh(); msg(alu ? 'Aluno excluído' : `Funcionário excluído. ${r.transferidos || 0} registo(s) passaram para a Direção Geral.`); }, 'Excluir definitivamente');
    el.querySelector('h3').insertAdjacentHTML('afterend', alu ? `<p class="mu" style="margin-bottom:1rem">Vai excluir <b>${esc(u.nome)}</b>. Esta ação não pode ser desfeita.</p>` : `<p class="mu" style="margin-bottom:1rem">Vai excluir <b>${esc(u.nome)}</b>. Todos os registos ligados a esta conta (cursos, turmas, carteiras, produtos, campanhas, leads e pedidos) passam automaticamente para a <b>Direção Geral</b>. Esta ação não pode ser desfeita.</p>`);
    el.querySelector('#fb').classList.add('r');
  }
});

MENU.SUPERADMIN.push(['site', 'Site (página inicial)', 'pages-line']);
MENU.MKT.splice(MENU.MKT.length - 1, 0, ['site', 'Site (página inicial)', 'pages-line']);


(() => {
  const st = document.createElement('style');
  st.textContent = `.sd-top{display:flex;flex-wrap:wrap;gap:.6rem 1rem;align-items:center;justify-content:space-between;background:#fff;border:1px solid rgba(0,0,0,.125);border-radius:.25rem;padding:.8rem 1rem;margin-bottom:1rem}
.sd-st{display:inline-flex;align-items:center;gap:.45rem;font-weight:600;font-size:.85rem;padding:.4rem .9rem;border-radius:99px}.sd-st small{font-weight:400;opacity:.85}
.sd-st.ok{background:#dcfce7;color:#15803d}.sd-st.am{background:#fef3c7;color:#b45309}.sd-st.az{background:#dbeafe;color:#1d4ed8}
.sd-bt{display:flex;flex-wrap:wrap;gap:.4rem}.sd-bt .btn{width:auto}
.sd-resp{background:#fffbeb;border:1px solid #fde68a;border-radius:.25rem;padding:.8rem 1rem;margin-bottom:1rem;display:flex;flex-wrap:wrap;gap:.6rem 1rem;align-items:center}.sd-resp>div{flex:1;min-width:240px}.sd-resp select{width:auto;min-width:230px;margin:0!important}
.sd-nav{display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:1rem}
.sd-n{display:inline-flex;align-items:center;gap:.4rem;border:1px solid #dee2e6;background:#fff;border-radius:99px;padding:.3rem .8rem .3rem .35rem;font-size:.8rem;cursor:pointer;color:#344054;transition:.15s}.sd-n:hover{border-color:#1d4ed8}
.sd-n b{width:22px;height:22px;border-radius:50%;background:#e9ecef;display:grid;place-items:center;font-size:.7rem}.sd-n.on{background:#0b2a6b;color:#fff;border-color:#0b2a6b}.sd-n.on b{background:#f5b800;color:#101828}
.sd-n em{width:8px;height:8px;border-radius:50%;background:#16a34a}.sd-n em.n{background:#cbd5e1}
.sd-grid{display:grid;grid-template-columns:minmax(360px,1fr) minmax(0,1.15fr);gap:1rem;align-items:start}
.sd-card{background:#fff;border:1px solid rgba(0,0,0,.125);border-radius:.25rem}
.sd-h{display:flex;align-items:flex-start;gap:.9rem;padding:1rem 1.1rem;background:linear-gradient(110deg,#0b2a6b,#1d4ed8);color:#fff;border-radius:.25rem .25rem 0 0}
.sd-ic{flex:none;width:46px;height:46px;border-radius:14px;background:rgba(255,255,255,.16);display:grid;place-items:center;font-size:1.4rem;color:#f5b800}
.sd-h>div:not(.sd-mapa){flex:1;min-width:0}.sd-h small{opacity:.75;text-transform:uppercase;letter-spacing:.06em;font-size:.68rem}.sd-h h3{margin:.1rem 0 .25rem!important;font-size:1.15rem;font-weight:600;color:#fff}.sd-h p{margin:0;font-size:.8rem;opacity:.9}
.sd-mapa{flex:none;width:34px;height:84px;display:flex;flex-direction:column;gap:2px;padding:3px;background:rgba(255,255,255,.14);border-radius:6px}.sd-mapa i{display:block;background:rgba(255,255,255,.4);border-radius:2px;cursor:pointer;min-height:3px}.sd-mapa i.on{background:#f5b800}.sd-mapa i.off{opacity:.35}
.sd-tg{padding:.8rem 1.1rem;border-bottom:1px solid #eef0f4;background:#f8fafc}
.sd-body{padding:1.1rem}.sd-body.off{opacity:.55}
.sd-f{margin-bottom:1rem}.sd-l{display:block;font-size:.8rem;font-weight:600;color:#344054;margin-bottom:.3rem}.sd-aj{display:block;color:#667085;font-size:.75rem;margin-top:-.4rem;line-height:1.4}
.sd-in{margin:0 0 .5rem!important}.sd-iw{position:relative}.sd-iw>i{position:absolute;left:.7rem;top:.62rem;color:#98a2b3}.sd-iw .sd-in.u{padding-left:2.1rem}
.sd-sw{display:inline-flex;align-items:center;gap:.6rem;cursor:pointer;font-size:.88rem;font-weight:600;color:#344054}.sd-sw input{position:absolute;opacity:0;width:0!important;height:0}
.sd-sw i{position:relative;width:42px;height:24px;border-radius:99px;background:#cbd5e1;transition:.2s;flex:none}.sd-sw i:after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:.2s;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.sd-sw input:checked+i{background:#16a34a}.sd-sw input:checked+i:after{left:21px}.sd-sw input:focus-visible+i{outline:3px solid #93c5fd}
.sd-cor{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem}.sd-cs{width:30px;height:30px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #cbd5e1;cursor:pointer;padding:0}.sd-cs.on{box-shadow:0 0 0 3px #1d4ed8}
.sd-cor input[type=color]{width:40px!important;height:32px;padding:0;margin:0!important;border-radius:6px;cursor:pointer}.sd-cor code{font-size:.75rem;color:#667085}
.sd-img{display:flex;gap:.8rem;align-items:flex-start}.sd-th{flex:none;width:96px;height:72px;border-radius:10px;background:#eef2f7 center/cover;display:grid;place-items:center;color:#98a2b3;font-size:1.6rem;border:1px solid #dee2e6}.sd-ia{flex:1;min-width:0}
.sd-vt{display:block;font-size:.75rem;color:#b45309;margin-top:-.3rem}.sd-vt.ok{color:#15803d}
.sd-ico{display:inline-flex;align-items:center;gap:.5rem;border:1px solid #ced4da;background:#fff;border-radius:.25rem;padding:.35rem .7rem;cursor:pointer;font-size:.85rem}.sd-ico i:first-child{font-size:1.25rem;color:#1d4ed8}.sd-ico span{color:#667085;font-size:.75rem}
.sd-list{display:grid;gap:.7rem}.sd-it{border:1px solid #e5e7eb;border-radius:10px;padding:.8rem .9rem;background:#fafbff}.sd-ith{display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:.6rem}.sd-ith>span{display:flex;gap:.3rem;flex-wrap:wrap}
.sd-cur{display:grid;gap:.35rem;max-height:240px;overflow:auto;border:1px solid #e5e7eb;border-radius:10px;padding:.5rem}.sd-cur.off{opacity:.5}.sd-cur label{display:flex;align-items:center;gap:.6rem;font-size:.85rem;cursor:pointer;padding:.25rem .3rem;border-radius:6px}.sd-cur label:hover{background:#f4f6fb}.sd-cur input{width:auto!important;margin:0!important}.sd-cur span{flex:1}.sd-cur em{font-style:normal;font-size:.7rem;font-weight:700;background:#1d4ed8;color:#fff;border-radius:99px;min-width:20px;text-align:center}.sd-cur em:empty{display:none}
.sd-pv{position:sticky;top:70px}.sd-pvh{display:flex;align-items:center;gap:.7rem;background:#1f2937;color:#fff;padding:.5rem .8rem;border-radius:.25rem .25rem 0 0;font-size:.8rem}.sd-pvh b{flex:1;font-weight:500}.sd-pvh .btn{width:auto}
.sd-dots{display:flex;gap:5px}.sd-dots i{width:10px;height:10px;border-radius:50%;background:#ef4444}.sd-dots i:nth-child(2){background:#f59e0b}.sd-dots i:nth-child(3){background:#22c55e}
.sd-fr{position:relative;overflow:hidden;background:#fff;border:1px solid #1f2937;border-top:0;height:520px}.sd-fr iframe{position:absolute;top:0;left:0;width:1280px;height:900px;border:0;transform-origin:0 0}
.sd-icg{display:grid;grid-template-columns:repeat(6,1fr);gap:.4rem}.sd-icg button{aspect-ratio:1;border:1px solid #dee2e6;background:#fff;border-radius:10px;font-size:1.4rem;color:#344054;cursor:pointer;width:auto!important}.sd-icg button:hover{border-color:#1d4ed8;color:#1d4ed8}.sd-icg button.on{background:#1d4ed8;color:#fff;border-color:#1d4ed8}
main .sd-it input,main .sd-it textarea{background:#fff}
@media(max-width:1100px){.sd-grid{grid-template-columns:1fr}.sd-pv{position:static}}`;
  document.head.append(st);
})();

const SITE_CORES = [['#f5b800', 'Dourado CM'], ['#1d4ed8', 'Azul CM'], ['#0b2a6b', 'Azul escuro CM'], ['#16a34a', 'Verde'], ['#dc2626', 'Vermelho'], ['#101828', 'Preto']];
const SITE_ICONES = ['graduation-cap-line', 'book-open-line', 'award-line', 'medal-line', 'team-line', 'group-line', 'time-line', 'calendar-check-line', 'shield-check-line', 'star-line', 'heart-line', 'lightbulb-line', 'rocket-line', 'trophy-line', 'bar-chart-line', 'line-chart-line', 'briefcase-line', 'building-line', 'global-line', 'computer-line', 'smartphone-line', 'video-line', 'play-circle-line', 'customer-service-2-line', 'chat-smile-line', 'mail-line', 'phone-line', 'map-pin-line', 'money-dollar-circle-line', 'wallet-line', 'secure-payment-line', 'file-text-line', 'pencil-ruler-2-line', 'tools-line', 'plant-line', 'thumb-up-line', 'compass-3-line', 'flag-line', 'user-star-line', 'search-eye-line', 'hand-heart-line', 'wifi-line', 'qr-code-line', 'bookmark-line'];
const SITE_SECS = [
  { id: 'aviso', t: 'Faixa de aviso', ico: 'notification-3-line', onde: 'Faixa colorida no topo de todo o site', alvo: 'sec-aviso', toggle: 'aviso.ativo', h: 1, campos: [
    { p: 'aviso.texto', l: 'Mensagem do aviso', max: 200, aj: 'Ex.: Inscrições abertas até 30 de Janeiro!' }, { p: 'aviso.linkTexto', l: 'Texto do link (opcional)', max: 40 }, { p: 'aviso.link', l: 'Link do aviso', t: 'url' },
    { p: 'aviso.cor', l: 'Cor da faixa', t: 'cor', aj: 'O texto fica claro ou escuro automaticamente.' }, { p: 'aviso.fechavel', l: 'Permitir que o visitante feche o aviso', t: 'check' }] },
  { id: 'cabecalho', t: 'Cabeçalho e marca', ico: 'layout-top-line', onde: 'Barra azul fixa no topo, com o logótipo e o menu', alvo: 'sec-cabecalho', h: 1, campos: [
    { p: 'marca.nome', l: 'Nome da instituição', max: 60, aj: 'Aparece no cabeçalho e no rodapé.' }, { p: 'marca.logo', l: 'Logótipo', t: 'img', maxpx: 600 },
    { p: 'seo.titulo', l: 'Título do separador do navegador', max: 90, aj: 'É o que aparece no separador e nos resultados do Google.' }, { p: 'seo.descricao', l: 'Descrição para o Google e redes sociais', t: 'area', max: 200 }] },
  { id: 'hero', t: 'Destaque principal', ico: 'image-2-line', onde: 'Primeiro ecrã: grande imagem com título e botões', alvo: 'sec-hero', h: 3, campos: [
    { p: 'hero.titulo', l: 'Título principal', t: 'area', rows: 2, max: 160 }, { p: 'hero.subtitulo', l: 'Texto de apoio', t: 'area', max: 300 }, { p: 'hero.imagem', l: 'Imagem de fundo', t: 'img', maxpx: 1600, aj: 'Use uma imagem larga (mínimo 1400 px). Fica com uma camada azul por cima.' },
    { p: 'hero.botaoTexto', l: 'Botão principal: texto', max: 40 }, { p: 'hero.botaoLink', l: 'Botão principal: link', t: 'url' }, { p: 'hero.botao2Texto', l: 'Botão secundário: texto', max: 40 }, { p: 'hero.botao2Link', l: 'Botão secundário: link', t: 'url' }] },
  { id: 'numeros', t: 'Números da instituição', ico: 'bar-chart-2-line', onde: 'Faixa de cartões com números, logo abaixo do destaque principal', alvo: 'sec-numeros', toggle: 'numeros.ativo', h: 1, campos: [
    { p: 'numeros.itens', t: 'lista', rot: 'Número', max: 4, novo: { valor: '', rotulo: '', icone: 'star-line' }, aj: 'Troque pelos números reais (ex.: 500+ Alunos formados). Números animam ao aparecer.', item: [{ k: 'icone', l: 'Ícone', t: 'icone' }, { k: 'valor', l: 'Valor (ex.: 500+)', max: 20 }, { k: 'rotulo', l: 'Legenda', max: 50 }] }] },
  { id: 'inscrever', t: 'Como se inscrever', ico: 'question-line', onde: 'Duas colunas: vídeo ou passos à esquerda, motivos à direita', alvo: 'sec-inscrever', toggle: 'inscrever.ativo', h: 2, campos: [
    { p: 'inscrever.titulo', l: 'Título da esquerda', max: 80 }, { p: 'inscrever.video', l: 'Vídeo do YouTube (opcional)', t: 'video', aj: 'Se não colocar vídeo, aparecem os passos abaixo.' },
    { p: 'inscrever.passos', t: 'lista', rot: 'Passo', max: 5, novo: { titulo: '', texto: '' }, item: [{ k: 'titulo', l: 'Título do passo', max: 60 }, { k: 'texto', l: 'Descrição', t: 'area', rows: 2, max: 160 }] },
    { p: 'inscrever.titulo2', l: 'Título da direita', max: 90 }, { p: 'inscrever.texto', l: 'Texto da direita', t: 'area', rows: 5, max: 700 }, { p: 'inscrever.botaoTexto', l: 'Botão: texto', max: 40 }, { p: 'inscrever.botaoLink', l: 'Botão: link (ex.: WhatsApp)', t: 'url' }] },
  { id: 'vantagens', t: 'Vantagens (cartões)', ico: 'medal-line', onde: 'Cartões brancos com ícones, a seguir a “Como se inscrever”', alvo: 'sec-vantagens', toggle: 'vantagens.ativo', h: 1, campos: [
    { p: 'vantagens.itens', t: 'lista', rot: 'Cartão', max: 6, novo: { icone: 'star-line', titulo: '', texto: '' }, item: [{ k: 'icone', l: 'Ícone', t: 'icone' }, { k: 'titulo', l: 'Título', max: 60 }, { k: 'texto', l: 'Texto', t: 'area', rows: 3, max: 200 }] }] },
  { id: 'destaque', t: 'Faixa promocional', ico: 'megaphone-line', onde: 'Faixa grande colorida com imagem (ex.: formação para empresas)', alvo: 'sec-destaque', toggle: 'destaque.ativo', h: 1, campos: [
    { p: 'destaque.titulo', l: 'Título', max: 90 }, { p: 'destaque.subtitulo', l: 'Subtítulo', max: 120 }, { p: 'destaque.texto', l: 'Texto', t: 'area', max: 400 }, { p: 'destaque.botaoTexto', l: 'Botão: texto', max: 40 }, { p: 'destaque.botaoLink', l: 'Botão: link', t: 'url' },
    { p: 'destaque.imagem', l: 'Imagem (opcional)', t: 'img', maxpx: 1200 }, { p: 'destaque.estilo', l: 'Cor da faixa', t: 'select', o: [['azul', 'Azul CM'], ['escuro', 'Azul escuro'], ['dourado', 'Dourado CM']] }] },
  { id: 'cursos', t: 'Cursos em destaque', ico: 'book-open-line', onde: 'Grelha de cartões com os cursos, a meio da página', alvo: 'sec-cursos', toggle: 'cursos.ativo', h: 2, campos: [
    { p: 'cursos.titulo', l: 'Título da secção', max: 80 }, { p: 'cursos.modo', l: 'Que cursos mostrar', t: 'select', o: [['auto', 'Automático: os mais recentes'], ['manual', 'Escolher os cursos manualmente']] },
    { p: 'cursos.max', l: 'Quantidade máxima de cursos', t: 'num', min: 3, maxv: 12 }, { p: 'cursos.ids', l: 'Cursos a mostrar (modo manual; a ordem é a da seleção)', t: 'cursos' },
    { p: 'cursos.botaoTexto', l: 'Botão final: texto', max: 40 }, { p: 'cursos.botaoLink', l: 'Botão final: link', t: 'url' }] },
  { id: 'equipa', t: 'Faça parte da equipa', ico: 'team-line', onde: 'Texto à esquerda e imagem à direita, depois dos cursos', alvo: 'sec-equipa', toggle: 'equipa.ativo', h: 1, campos: [
    { p: 'equipa.titulo', l: 'Título', max: 80 }, { p: 'equipa.texto', l: 'Texto', t: 'area', rows: 4, max: 500 }, { p: 'equipa.botaoTexto', l: 'Botão: texto', max: 40 }, { p: 'equipa.botaoLink', l: 'Botão: link', t: 'url' }, { p: 'equipa.imagem', l: 'Imagem (opcional)', t: 'img', maxpx: 1200 }] },
  { id: 'parceiros', t: 'Instituições parceiras', ico: 'building-4-line', onde: 'Faixa azul inclinada com os logótipos dos parceiros', alvo: 'sec-parceiros', toggle: 'parceiros.ativo', h: 1, campos: [
    { p: 'parceiros.titulo', l: 'Título', max: 80 }, { p: 'parceiros.itens', t: 'lista', rot: 'Parceiro', max: 12, novo: { nome: '', logo: '', link: '' }, item: [{ k: 'nome', l: 'Nome', max: 60 }, { k: 'logo', l: 'Logótipo', t: 'img', maxpx: 600 }, { k: 'link', l: 'Link (opcional)', t: 'url' }] }] },
  { id: 'sobre', t: 'Quem somos (missão, visão, valores)', ico: 'information-line', onde: 'Faixa azul com texto e 3 cartões de missão, visão e valores', alvo: 'sec-sobre', toggle: 'sobre.ativo', h: 2, campos: [
    { p: 'sobre.titulo', l: 'Título', max: 60 }, { p: 'sobre.texto', l: 'Texto', t: 'area', rows: 5, max: 800 },
    { p: 'sobre.valores', t: 'lista', rot: 'Cartão', max: 4, novo: { icone: 'star-line', titulo: '', texto: '' }, item: [{ k: 'icone', l: 'Ícone', t: 'icone' }, { k: 'titulo', l: 'Título (ex.: Missão)', max: 40 }, { k: 'texto', l: 'Texto', t: 'area', rows: 3, max: 220 }] },
    { p: 'sobre.botaoTexto', l: 'Botão: texto', max: 40 }, { p: 'sobre.botaoLink', l: 'Botão: link', t: 'url' }] },
  { id: 'depoimentos', t: 'Testemunhos dos alunos', ico: 'chat-quote-line', onde: 'Vídeo e cartões deslizantes com opiniões de alunos', alvo: 'sec-depoimentos', toggle: 'depoimentos.ativo', h: 2, campos: [
    { p: 'depoimentos.titulo', l: 'Título', max: 80 }, { p: 'depoimentos.video', l: 'Vídeo do YouTube (opcional)', t: 'video' },
    { p: 'depoimentos.itens', t: 'lista', rot: 'Testemunho', max: 8, novo: { nome: '', foto: '', texto: '' }, item: [{ k: 'nome', l: 'Nome do aluno', max: 60 }, { k: 'foto', l: 'Foto (opcional)', t: 'img', maxpx: 400 }, { k: 'texto', l: 'Opinião', t: 'area', rows: 3, max: 300 }] }] },
  { id: 'rodape', t: 'Rodapé e contactos', ico: 'layout-bottom-line', onde: 'Faixa azul escura no fim da página', alvo: 'sec-rodape', h: 2, campos: [
    { p: 'rodape.descricao', l: 'Descrição da instituição', t: 'area', max: 300 }, { p: 'rodape.nuit', l: 'NUIT', max: 30 }, { p: 'rodape.nuel', l: 'NUEL', max: 30 }, { p: 'rodape.endereco', l: 'Endereço', max: 120 }, { p: 'rodape.telefone', l: 'Telefone', max: 30 }, { p: 'rodape.email', l: 'Email', max: 100 },
    { p: 'rodape.whatsapp', l: 'WhatsApp (só números, com 258)', max: 20, aj: 'Mostra o botão verde de WhatsApp no canto do site.' },
    { p: 'rodape.facebook', l: 'Facebook', t: 'url' }, { p: 'rodape.instagram', l: 'Instagram', t: 'url' }, { p: 'rodape.youtube', l: 'YouTube', t: 'url' }, { p: 'rodape.tiktok', l: 'TikTok', t: 'url' }, { p: 'rodape.linkedin', l: 'LinkedIn', t: 'url' }, { p: 'rodape.x', l: 'X (Twitter)', t: 'url' },
    { p: 'rodape.credito', l: 'Crédito do desenvolvedor', max: 80 }, { p: 'rodape.creditoLink', l: 'Link do crédito', t: 'url' }] }
];
const gP = (o, p) => String(p).split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const sP = (o, p, v) => { const ks = String(p).split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) a = a == null ? a : a[ks[i]]; if (a != null) a[ks[ks.length - 1]] = v; };
const cssU2 = u => String(u || '').replace(/['"()\\\s<>]/g, c => encodeURIComponent(c));
const ytOk = v => /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*?&)?v=|embed\/|shorts\/|live\/))([\w-]{11})|^[\w-]{11}$/.test(String(v || '').trim());
const sAcha = p => SITE_SECS.flatMap(s => s.campos).find(f => f.p === p);
const sSec = () => SITE_SECS.find(x => x.id === SITE.sec) || SITE_SECS[0];

function sCampo(f, base) {
  const p = base ? base + '.' + f.k : f.p, v = gP(SITE.cfg, p), t = f.t || 'text', aj = f.aj ? `<small class="sd-aj">${esc(f.aj)}</small>` : '', L = f.l ? `<label class="sd-l">${esc(f.l)}</label>` : '';
  let c = '';
  if (t === 'text' || t === 'url') c = `<div class="sd-iw">${t === 'url' ? ic('link-m') : ''}<input class="sd-in${t === 'url' ? ' u' : ''}" data-p="${p}" value="${esc(v)}" maxlength="${f.max || (t === 'url' ? 600 : 200)}" placeholder="${esc(f.ph || (t === 'url' ? 'https://...' : ''))}"></div>`;
  else if (t === 'area') c = `<textarea class="sd-in" rows="${f.rows || 3}" data-p="${p}" maxlength="${f.max || 500}">${esc(v)}</textarea>`;
  else if (t === 'num') c = `<input class="sd-in" type="number" data-p="${p}" data-n="1" min="${f.min}" max="${f.maxv}" value="${esc(v)}">`;
  else if (t === 'select') c = `<select class="sd-in" data-p="${p}">${f.o.map(o => `<option value="${esc(o[0])}" ${o[0] === v ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  else if (t === 'check') return `<div class="sd-f"><label class="sd-sw"><input type="checkbox" data-p="${p}" ${v ? 'checked' : ''}><i></i><span>${esc(f.l)}</span></label>${aj}</div>`;
  else if (t === 'cor') c = `<div class="sd-cor">${SITE_CORES.map(x => `<button type="button" class="sd-cs ${String(v).toLowerCase() === x[0] ? 'on' : ''}" style="background:${x[0]}" title="${esc(x[1])}" data-a="scor" data-p="${p}" data-v="${x[0]}"></button>`).join('')}<input type="color" data-p="${p}" value="${esc(v)}" title="Outra cor"><code>${esc(v)}</code></div>`;
  else if (t === 'img') c = `<div class="sd-img"><div class="sd-th" style="background-image:url('${cssU2(v)}')">${v ? '' : ic('image-add-line')}</div><div class="sd-ia"><div class="sd-bt"><button type="button" class="btn s" data-a="simg" data-p="${p}" data-max="${f.maxpx || 1000}">${ic('upload-2-line')} Escolher imagem</button>${v ? `<button type="button" class="btn s r" data-a="simgx" data-p="${p}">${ic('delete-bin-line')} Remover</button>` : ''}</div><input class="sd-in" data-p="${p}" value="${esc(v)}" placeholder="ou cole o link da imagem" style="margin-top:.4rem!important"></div></div>`;
  else if (t === 'video') c = `<input class="sd-in" data-p="${p}" data-vid="1" value="${esc(v)}" placeholder="https://www.youtube.com/watch?v=..."><small class="sd-vt ${ytOk(v) ? 'ok' : ''}">${v ? (ytOk(v) ? 'Vídeo do YouTube reconhecido' : 'Link do YouTube inválido') : 'Cole o link do YouTube'}</small>`;
  else if (t === 'icone') c = `<button type="button" class="sd-ico" data-a="sicone" data-p="${p}">${ic(v || 'star-line')}<span>${esc(v || 'star-line')}</span>${ic('arrow-down-s-line')}</button>`;
  else if (t === 'lista') { const arr = Array.isArray(v) ? v : [];
    c = `<div class="sd-list">${arr.map((it, i) => `<div class="sd-it"><div class="sd-ith"><b>${esc(f.rot)} ${i + 1}</b><span><button type="button" class="btn s l" data-a="smv" data-p="${p}" data-i="${i}" data-d="-1">${ic('arrow-up-line')} Subir</button><button type="button" class="btn s l" data-a="smv" data-p="${p}" data-i="${i}" data-d="1">${ic('arrow-down-line')} Descer</button><button type="button" class="btn s r" data-a="sdel" data-p="${p}" data-i="${i}">${ic('delete-bin-line')} Remover</button></span></div>${f.item.map(sf => sCampo(sf, p + '.' + i)).join('')}</div>`).join('')}${arr.length < f.max ? `<button type="button" class="btn s" data-a="sadd" data-p="${p}">${ic('add-line')} Adicionar ${esc(f.rot.toLowerCase())}</button>` : `<small class="sd-aj">Máximo de ${f.max} atingido.</small>`}</div>`; }
  else if (t === 'cursos') { const ids = Array.isArray(v) ? v : [];
    c = `<div class="sd-cur ${SITE.cfg.cursos.modo !== 'manual' ? 'off' : ''}">${SITE.cursos.length ? SITE.cursos.map(x => { const k = ids.indexOf(x.id); return `<label><input type="checkbox" data-cid="${x.id}" ${k >= 0 ? 'checked' : ''}><span>${esc(x.nome)}</span><em>${k >= 0 ? k + 1 : ''}</em></label>`; }).join('') : '<small class="sd-aj">Ainda não há cursos ativos (o financeiro tem de definir o preço para ativar).</small>'}</div>`; }
  return `<div class="sd-f">${L}${c}${aj}</div>`;
}
const sMapa = id => `<div class="sd-mapa" title="Posição na página">${SITE_SECS.map(s => `<i data-a="ssec" data-id="${s.id}" class="${s.id === id ? 'on' : ''} ${s.toggle && gP(SITE.cfg, s.toggle) === false ? 'off' : ''}" style="flex:${s.h || 1}" title="${esc(s.t)}"></i>`).join('')}</div>`;
function sForm() {
  const s = sSec(), on = s.toggle ? !!gP(SITE.cfg, s.toggle) : true;
  return `<div class="sd-h"><span class="sd-ic">${ic(s.ico)}</span><div><small>Está a editar</small><h3>${esc(s.t)}</h3><p>${ic('map-pin-2-line')} ${esc(s.onde)}</p></div>${sMapa(s.id)}</div>` +
    (s.toggle ? `<div class="sd-tg"><label class="sd-sw"><input type="checkbox" data-p="${s.toggle}" ${on ? 'checked' : ''}><i></i><span>Mostrar esta secção no site</span></label></div>` : '') +
    `<div class="sd-body ${on ? '' : 'off'}" id="sdbody">${s.campos.map(f => sCampo(f, '')).join('')}</div>`;
}
const sNav = () => SITE_SECS.map((s, i) => `<button type="button" class="sd-n ${s.id === SITE.sec ? 'on' : ''}" data-a="ssec" data-id="${s.id}" data-sid="${s.id}"><b>${i + 1}</b>${ic(s.ico)} <span>${esc(s.t)}</span>${s.toggle ? `<em class="${gP(SITE.cfg, s.toggle) ? 'y' : 'n'}"></em>` : ''}</button>`).join('');
const dthora = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
function sStatus() {
  const e = $('sst'); if (!e) return; const pub = SITE.publicado_em ? `<small>Última atualização: ${esc(dthora(SITE.publicado_em))}</small>` : '<small>Ainda não atualizado</small>';
  e.innerHTML = SITE.dirty ? `<span class="sd-st az">${ic('edit-2-line')} Alterações por guardar</span>` : SITE.alterado ? `<span class="sd-st am">${ic('draft-line')} Rascunho com alterações não publicadas ${pub}</span>` : `<span class="sd-st ok">${ic('checkbox-circle-line')} Site atualizado ${pub}</span>`;
}
const sResp = () => `<div class="sd-resp"><div><b>${ic('user-star-line')} Responsável pela personalização</b><br><small>A Direção Geral pode sempre personalizar o site. Escolha também um agente de marketing para poder editar e atualizar a página inicial.</small></div><select id="sdresp"><option value="">Só a Direção Geral</option>${SITE.mkts.map(u => `<option value="${u.id}" ${SITE.resp === u.id ? 'selected' : ''}>${esc(u.nome)} · ${esc(u.email)}</option>`).join('')}</select><button type="button" class="btn" data-a="sresp">${ic('save-line')} Guardar responsável</button></div>`;
function sHtml() {
  return `<h1>Site (página inicial)</h1><div class="sd-top"><div id="sst"></div><div class="sd-bt"><button type="button" class="btn l" data-a="ssave">${ic('save-line')} Guardar rascunho</button><button type="button" class="btn" style="background:#16a34a;border-color:#16a34a" data-a="spub">${ic('rocket-line')} Atualizar o site</button><button type="button" class="btn l" data-a="sdis">${ic('arrow-go-back-line')} Descartar alterações</button><button type="button" class="btn l" data-a="sres">${ic('restart-line')} Restaurar padrão</button><a class="btn l" href="/" target="_blank" rel="noopener">${ic('external-link-line')} Ver site publicado</a></div></div>` +
    (SITE.papel === 'SUPERADMIN' ? sResp() : `<div class="bn">${ic('user-star-line')} A Direção Geral atribuiu-lhe a responsabilidade de personalizar a página inicial.</div>`) +
    `<nav class="sd-nav" id="snav">${sNav()}</nav><div class="sd-grid"><div class="sd-card" id="sform">${sForm()}</div><div class="sd-pv"><div class="sd-pvh"><span class="sd-dots"><i></i><i></i><i></i></span><b>${ic('eye-line')} Pré-visualização em tempo real</b><a class="btn s l" href="/?preview=1" target="_blank" rel="noopener">${ic('external-link-line')} Ecrã inteiro</a></div><div class="sd-fr" id="sdfr"><iframe id="sdif" src="/?preview=1" title="Pré-visualização do site"></iframe></div><small class="sd-aj" style="margin-top:.5rem">O que escrever aparece aqui de imediato. A secção em edição fica contornada a dourado e o campo em que está a escrever pisca.</small></div></div>`;
}
V.site = async () => {
  const d = await api('/api/site/editor');
  if (d.semAcesso) { SITE = null; return `<h1>Site (página inicial)</h1><div class="bn">${ic('lock-line')} ${d.responsavel ? `A personalização da página inicial está atribuída a <b>${esc(d.responsavel)}</b>.` : 'A Direção Geral ainda não lhe atribuiu a responsabilidade de personalizar a página inicial.'} Peça à Direção Geral para o definir como responsável.</div>`; }
  const cursos = await g('/api/cursos');
  SITE = { cfg: d.rascunho, pub: d.publicado, sec: SITE && SITE.sec ? SITE.sec : 'aviso', dirty: false, alterado: d.alterado, publicado_em: d.publicado_em, cursos: Array.isArray(cursos) ? cursos : [], mkts: d.mkts || [], resp: d.responsavel_id, papel: d.papel };
  return sHtml();
};
AFT.site = () => { if (!SITE) return; sStatus(); sEscala(); const w = $('sdfr'); if (w && window.ResizeObserver) new ResizeObserver(sEscala).observe(w); };
function sEscala() { const w = $('sdfr'), f = $('sdif'); if (!w || !f) return; const k = Math.min(1, w.clientWidth / 1280) || 1; f.style.transform = `scale(${k})`; w.style.height = Math.round(900 * k) + 'px'; }
addEventListener('resize', sEscala);
const sCursos = () => { const c = SITE.cfg.cursos; if (!c.ativo) return []; const l = c.modo === 'manual' ? c.ids.map(id => SITE.cursos.find(x => x.id === id)).filter(Boolean) : SITE.cursos; return l.slice(0, c.max).map(x => ({ id: x.id, nome: x.nome, descricao: String(x.descricao || '').slice(0, 160), imagem: x.imagem, carga_horaria: x.carga_horaria, area: x.area, preco: x.preco, prestacoes: x.prestacoes })); };
let sT = 0;
function sPost(forcar) { clearTimeout(sT); sT = setTimeout(() => { const f = $('sdif'); if (!f || !f.contentWindow || !SITE) return; f.contentWindow.postMessage({ tipo: 'site-preview', cfg: SITE.cfg, cursos: sCursos(), sec: sSec().alvo, forcar: !!forcar }, location.origin); }, 120); }
function sFoco(p) { const f = $('sdif'); if (f && f.contentWindow) f.contentWindow.postMessage({ tipo: 'site-focus', f: p }, location.origin); }
function sRender(forcar) { const a = $('sform'), n = $('snav'); if (!a || !SITE) return; a.innerHTML = sForm(); if (n) n.innerHTML = sNav(); sStatus(); sPost(forcar); }
function sSetVal(p, v) { sP(SITE.cfg, p, v); SITE.dirty = true; sStatus(); sPost(); }
function sSet(t) {
  if (!SITE || !t || !t.closest || !t.closest('#sform')) return;
  if (t.dataset && t.dataset.cid) { const id = +t.dataset.cid, ids = SITE.cfg.cursos.ids; const i = ids.indexOf(id); if (t.checked && i < 0) ids.push(id); if (!t.checked && i >= 0) ids.splice(i, 1); SITE.dirty = true; sStatus(); document.querySelectorAll('.sd-cur label').forEach(l => { const inp = l.querySelector('input'), em = l.querySelector('em'), k = ids.indexOf(+inp.dataset.cid); if (em) em.textContent = k >= 0 ? k + 1 : ''; }); sPost(); return; }
  const p = t.dataset && t.dataset.p; if (!p) return;
  const v = t.type === 'checkbox' ? t.checked : (t.dataset.n ? Number(t.value) : t.value);
  sP(SITE.cfg, p, v); SITE.dirty = true; sStatus();
  if (t.type === 'checkbox' && /\.ativo$/.test(p)) { const b = $('sdbody'), dot = document.querySelector(`.sd-n[data-sid="${SITE.sec}"] em`); if (b) b.classList.toggle('off', !v); if (dot) dot.className = v ? 'y' : 'n'; document.querySelectorAll('.sd-mapa i').forEach(i => { if (i.dataset.id === SITE.sec) i.classList.toggle('off', !v); }); }
  if (t.dataset.vid) { const s = t.parentElement.querySelector('.sd-vt'); if (s) { s.className = 'sd-vt' + (ytOk(v) ? ' ok' : ''); s.textContent = v ? (ytOk(v) ? 'Vídeo do YouTube reconhecido' : 'Link do YouTube inválido') : 'Cole o link do YouTube'; } }
  if (t.type === 'color') { const c = t.parentElement.querySelector('code'); if (c) c.textContent = v; }
  const th = t.closest('.sd-img'); if (th) { const e = th.querySelector('.sd-th'); if (e) e.style.backgroundImage = `url('${cssU2(v)}')`; }
  if (p === 'cursos.modo') { sRender(); return; }
  sPost();
}
document.addEventListener('input', e => sSet(e.target));
document.addEventListener('change', e => sSet(e.target));
document.addEventListener('focusin', e => { const t = e.target; if (SITE && t && t.closest && t.closest('#sform') && t.dataset && t.dataset.p) sFoco(t.dataset.p); });
addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.tipo === 'site-ready') sPost(true); });

Object.assign(ACT, {
  ssec: d => { if (!SITE) return; SITE.sec = d.id; sRender(true); },
  scor: d => { sSetVal(d.p, d.v); sRender(); },
  simg: d => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { if (!i.files[0]) return; try { const mx = +d.max || 1000, u = await up(i.files[0], mx, mx > 1000 ? .8 : .72); sSetVal(d.p, u); sRender(); msg('Imagem carregada'); } catch (e) { msg(e.message); } }; i.click(); },
  simgx: d => { sSetVal(d.p, ''); sRender(); },
  sicone: d => { const cur = gP(SITE.cfg, d.p), el = modal(`<h3>Escolher ícone</h3><div class="sd-icg">${SITE_ICONES.map(n => `<button type="button" class="${n === cur ? 'on' : ''}" data-ic="${n}" title="${n}"><i class="ri-${n}"></i></button>`).join('')}</div>`); el.addEventListener('click', e => { const b = e.target.closest('[data-ic]'); if (!b) return; sSetVal(d.p, b.dataset.ic); el.remove(); sRender(); }); },
  sadd: d => { const f = sAcha(d.p), a = gP(SITE.cfg, d.p); if (!f || !Array.isArray(a) || a.length >= f.max) return; a.push(JSON.parse(JSON.stringify(f.novo))); SITE.dirty = true; sRender(); },
  sdel: d => { const a = gP(SITE.cfg, d.p); if (!Array.isArray(a)) return; a.splice(+d.i, 1); SITE.dirty = true; sRender(); },
  smv: d => { const a = gP(SITE.cfg, d.p), i = +d.i, j = i + +d.d; if (!Array.isArray(a) || j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; SITE.dirty = true; sRender(); },
  ssave: async () => { const r = await api('/api/site/rascunho', 'PUT', { cfg: SITE.cfg }); SITE.cfg = r.cfg; SITE.dirty = false; SITE.alterado = r.alterado; sRender(); msg('Rascunho guardado. Ainda não está visível no site.'); },
  spub: () => { const el = form('Atualizar o site', [], async () => { const r = await api('/api/site/publicar', 'POST', { cfg: SITE.cfg }); SITE.cfg = r.cfg; SITE.pub = JSON.parse(JSON.stringify(r.cfg)); SITE.dirty = false; SITE.alterado = false; SITE.publicado_em = r.publicado_em; sRender(); msg('Site atualizado! As alterações já estão visíveis na página inicial.'); }, 'Atualizar agora');
    el.querySelector('h3').insertAdjacentHTML('afterend', '<p class="mu" style="margin-bottom:1rem">Tudo o que está no editor (incluindo alterações ainda não guardadas) passa a ser visível a todos os visitantes da página inicial, de imediato.</p>'); el.querySelector('#fb').style.background = '#16a34a'; },
  sdis: () => { const el = form('Descartar alterações', [], async () => { const r = await api('/api/site/descartar', 'POST', {}); SITE.cfg = r.cfg; SITE.dirty = false; SITE.alterado = false; sRender(true); msg('Alterações descartadas'); }, 'Descartar');
    el.querySelector('h3').insertAdjacentHTML('afterend', '<p class="mu" style="margin-bottom:1rem">O rascunho volta a ser igual ao que está publicado. Esta ação não pode ser desfeita.</p>'); el.querySelector('#fb').classList.add('r'); },
  sres: () => { const el = form('Restaurar conteúdo padrão', [], async () => { const r = await api('/api/site/restaurar', 'POST', {}); SITE.cfg = r.cfg; SITE.dirty = false; SITE.alterado = true; sRender(true); msg('Conteúdo padrão carregado no rascunho. Clique em "Atualizar o site" para publicar.'); }, 'Restaurar');
    el.querySelector('h3').insertAdjacentHTML('afterend', '<p class="mu" style="margin-bottom:1rem">Os textos e imagens do rascunho voltam ao conteúdo original da CM CETROPROHC. O site publicado só muda quando clicar em “Atualizar o site”.</p>'); el.querySelector('#fb').classList.add('r'); },
  sresp: async () => { const v = $('sdresp').value, r = await api('/api/site/responsavel', 'POST', { usuario_id: v ? +v : null }); SITE.resp = v ? +v : null; msg(r.responsavel ? `${r.responsavel} é agora o responsável pelo site` : 'Só a Direção Geral personaliza o site'); }
});

Object.assign(ACT, {
  vcurso: d => {
    const c = CURSOS.find(x => x.id == d.id); if (!c) return msg('Curso não encontrado');
    const li = (k, v) => v === null || v === undefined || v === '' ? '' : `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`, din = v => v == null ? '' : money(v), dt = v => { const x = new Date(v); return isNaN(x) ? '' : x.toLocaleDateString('pt-PT'); };
    const bt = []; if (['COO', 'SUPERADMIN'].includes(R)) bt.push(B('ecurso', c.id, ic('edit-line') + ' Editar curso')); if (['FIN', 'SUPERADMIN'].includes(R)) bt.push(B('preco', c.id, ic('price-tag-3-line') + ' Definir preço'));
    ver(c.nome, `${/^https?:/.test(c.imagem || '') ? `<img class="cv-img" src="${esc(c.imagem)}" alt="">` : ''}<p style="white-space:pre-wrap;margin-bottom:1rem">${esc(c.descricao || 'Sem descrição.')}</p><div class="dg">${li('Estado', c.status == 'ativo' ? 'Ativo' : 'Por ativar (falta o preço)')}${li('Área', c.area)}${li('Carga horária', c.carga_horaria ? c.carga_horaria + ' horas' : '')}${li('Preço', din(c.preco))}${li('Inscrição', din(c.preco_inscricao))}${li('Certificado', din(c.preco_certificado))}${li('Prestações', c.prestacoes)}${li('Criado em', dt(c.createdAt))}${li('Atualizado em', dt(c.updatedAt))}</div>${bt.length ? `<h5 class="dh">Ações</h5><div class="acts">${bt.join('')}</div>` : ''}`, 'wide');
  },
  ecurso: d => {
    const c = CURSOS.find(x => x.id == d.id); if (!c) return msg('Curso não encontrado'); document.querySelectorAll('.ov').forEach(o => o.remove());
    const el = form('Editar curso', [{ id: 'nome', l: 'Nome', v: c.nome }, { id: 'descricao', l: 'Descrição', t: 'textarea', v: c.descricao }, { id: 'carga_horaria', l: 'Carga horária (h)', t: 'number', v: c.carga_horaria }, { id: 'area', l: 'Área', v: c.area }, { id: 'imagem', l: 'Nova imagem (deixe vazio para manter a atual)', t: 'file', v: c.imagem || '' }],
      async v => { await api('/api/cursos/' + c.id, 'PUT', v); await refresh(); msg('Curso atualizado'); }, 'Guardar alterações');
    if (/^https?:/.test(c.imagem || '')) el.querySelector('h3').insertAdjacentHTML('afterend', `<img class="cv-img" src="${esc(c.imagem)}" alt="">`);
  }
});


MENU.SUPERADMIN.push(['backup', 'Backup e restauro', 'database-2-line']);

const BK_ORDEM = ['cm_usuarios', 'cm_cursos', 'cm_turmas', 'cm_inscricao', 'cm_carteiras', 'cm_produtos', 'cm_pedidos', 'cm_cupons', 'cm_campanhas', 'cm_leads', 'cm_tickets', 'cm_config', 'cm_auditoria'];
const BK_NOMES = { cm_usuarios: 'Utilizadores', cm_cursos: 'Cursos', cm_turmas: 'Turmas', cm_inscricao: 'Inscrições', cm_carteiras: 'Carteiras', cm_produtos: 'Produtos', cm_pedidos: 'Pedidos', cm_cupons: 'Cupões', cm_campanhas: 'Campanhas', cm_leads: 'Leads', cm_tickets: 'Suporte', cm_config: 'Configuração do site', cm_auditoria: 'Auditoria' };
let BK = null;

(() => {
  const st = document.createElement('style');
  st.textContent = `.bk-av{background:#fff7e6;border:1px solid #fcd9a0;border-radius:.4rem;padding:.8rem 1rem;margin-bottom:1rem;font-size:.88rem;line-height:1.5}.bk-av ul{margin:.4rem 0 0 1.1rem;padding:0}.bk-bar{height:8px;background:#e5e7eb;border-radius:99px;overflow:hidden;margin:.6rem 0}.bk-bar>div{height:100%;width:0;background:#1d4ed8;transition:width .2s}`;
  document.head.append(st);
})();

V.backup = async () => {
  const info = await api('/api/backup/info');
  return `<h1>Backup e restauro</h1>
  <div class="bk-av"><b>${ic('error-warning-line')} Leia antes de continuar</b><ul>
    <li>O ficheiro de backup contém <b>todos os dados da plataforma</b>: contas, senhas (cifradas), documentos de alunos, pagamentos, etc.</li>
    <li><b>Guarde-o num local seguro</b> (disco externo, nuvem privada). Nunca o partilhe nem o envie por canais públicos.</li>
    <li>Quem tiver este ficheiro pode restaurar todos os dados noutra instalação com o mesmo código.</li>
    <li>Faça backups regularmente (por exemplo, semanalmente).</li></ul></div>
  <div class="pn"><h3>${ic('download-cloud-2-line')} Fazer backup</h3>
    <p class="mu" style="margin:.4rem 0 .8rem">Gera um ficheiro <b>.json</b> com toda a base de dados e descarrega-o para o seu computador.</p>
    ${B('bkexp', 0, ic('download-cloud-2-line') + ' Gerar backup (JSON)')}</div>
  <div class="pn" style="margin-top:1rem"><h3>${ic('upload-cloud-2-line')} Restaurar dados</h3>
    <p class="mu" style="margin:.4rem 0 .8rem">Escolha um ficheiro de backup para copiar os dados para esta base de dados. Registos que já existem (mesmo ID ou email/código repetido) <b>não são substituídos</b>: no fim recebe um relatório com os que não foram copiados.</p>
    <p class="mu" style="margin-bottom:.8rem">Para uma migração completa, restaure numa instalação nova e vazia (antes de criar qualquer conta).</p>
    ${B('bkres', 0, ic('upload-cloud-2-line') + ' Escolher ficheiro e restaurar')}</div>
  <h3 style="margin-top:1.5rem">Dados atuais</h3>` +
    tab(['Tabela', 'Registos'], info.tabelas.map(t => `<tr><td>${esc(BK_NOMES[t.nome] || t.nome)}</td><td>${t.total}</td></tr>`));
};

const bkEl = titulo => {
  const el = modal(`<h3>${titulo}</h3><p class="mu" id="bkst">A preparar...</p><div class="bk-bar"><div id="bkbar"></div></div><p class="mu">Não feche esta janela nem o navegador até terminar.</p>`);
  return { el, st: t => { const e = el.querySelector('#bkst'); if (e) e.textContent = t; }, bar: p => { const e = el.querySelector('#bkbar'); if (e) e.style.width = Math.min(100, Math.round(p * 100)) + '%'; } };
};
const bkSaida = e => { e.preventDefault(); e.returnValue = ''; };
const bkLotes = (linhas, max = 1.2e6) => {
  const L = []; let a = [], n = 0;
  for (const r of linhas) { const s = JSON.stringify(r).length; if (a.length && (n + s > max || a.length >= 300)) { L.push(a); a = []; n = 0; } a.push(r); n += s; }
  if (a.length) L.push(a); return L;
};

async function bkLer(f) {
  let d; try { d = JSON.parse(await f.text()); } catch (e) { return msg('Ficheiro inválido: não é um JSON.'); }
  if (!d || d.formato !== 'cm-backup' || !d.tabelas || typeof d.tabelas !== 'object') return msg('Este ficheiro não é um backup desta plataforma.');
  const nomes = BK_ORDEM.filter(n => Array.isArray(d.tabelas[n]));
  if (!nomes.length) return msg('O backup está vazio.');
  BK = d;
  const total = nomes.reduce((a, n) => a + d.tabelas[n].length, 0);
  ver('Restaurar backup', `<p class="mu" style="margin-bottom:.6rem">Backup criado em <b>${esc(new Date(d.criado_em).toLocaleString('pt-PT'))}</b>${d.gerado_por ? ' por ' + esc(d.gerado_por) : ''}: <b>${total}</b> registos.</p>` +
    tab(['Tabela', 'No backup'], nomes.map(n => `<tr><td>${esc(BK_NOMES[n] || n)}</td><td>${d.tabelas[n].length}</td></tr>`)) +
    `<div class="bk-av" style="margin-top:1rem">Os dados serão <b>acrescentados</b> a esta base de dados. Registos que já existam não são alterados nem duplicados. Contas com o mesmo email também são ignoradas.</div>
     ${B('bkgo', 0, ic('upload-cloud-2-line') + ' Restaurar agora')}`, 'wide');
}

Object.assign(ACT, {
  bkexp: async () => {
    const prog = bkEl('A gerar o backup'); addEventListener('beforeunload', bkSaida);
    try {
      const info = await api('/api/backup/info'), total = info.tabelas.reduce((a, t) => a + t.total, 0) || 1; let feitos = 0;
      const out = { formato: 'cm-backup', versao: 1, criado_em: new Date().toISOString(), gerado_por: U.email, contagem: {}, tabelas: {} };
      for (const t of info.tabelas) {
        const linhas = []; let depois = 0;
        for (;;) {
          prog.st(`${BK_NOMES[t.nome] || t.nome}: ${linhas.length} de ${t.total}`);
          const r = await api(`/api/backup/exportar?tabela=${encodeURIComponent(t.nome)}&depois=${depois}`, 'GET', undefined, { timeout: 90000 });
          linhas.push(...r.linhas); feitos += r.linhas.length; prog.bar(feitos / total);
          if (r.fim || !r.linhas.length) break; depois = r.ultimo;
        }
        out.tabelas[t.nome] = linhas; out.contagem[t.nome] = linhas.length;
      }
      prog.st('A preparar o ficheiro...');
      const blob = new Blob([JSON.stringify(out)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `backup-cm-cetroprohc-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      const n = Object.values(out.contagem).reduce((x, y) => x + y, 0);
      await api('/api/backup/registar', 'POST', { acao: 'backup_exportar', detalhe: n + ' registos' }).catch(() => { });
      prog.el.remove();
      ver('Backup concluído', `<p><b>${n}</b> registos foram guardados no ficheiro descarregado.</p><div class="bk-av" style="margin-top:.8rem"><b>Guarde bem este ficheiro.</b> Contém dados sensíveis (contas, documentos, pagamentos). Guarde-o em local seguro e não o partilhe.</div>`);
    } catch (e) { prog.el.remove(); throw e; } finally { removeEventListener('beforeunload', bkSaida); }
  },
  bkres: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { if (i.files[0]) bkLer(i.files[0]); }; i.click(); },
  bkgo: async () => {
    const d = BK; if (!d) return; fechar();
    const nomes = BK_ORDEM.filter(n => Array.isArray(d.tabelas[n])), total = nomes.reduce((a, n) => a + d.tabelas[n].length, 0) || 1;
    const prog = bkEl('A restaurar dados'), res = []; let feitos = 0; addEventListener('beforeunload', bkSaida);
    try {
      for (const n of nomes) {
        const linhas = d.tabelas[n], r = { nome: n, total: linhas.length, inseridas: 0, existentes: 0, erros: [] };
        for (const lote of bkLotes(linhas)) {
          prog.st(`${BK_NOMES[n] || n}: ${feitos} de ${total} registos`);
          try { const x = await api('/api/backup/restaurar', 'POST', { tabela: n, linhas: lote }, { timeout: 120000 }); r.inseridas += x.inseridas; r.existentes += x.existentes; r.erros.push(...(x.erros || [])); }
          catch (e) { r.erros.push(e.message); }
          feitos += lote.length; prog.bar(feitos / total);
        }
        res.push(r);
      }
    } finally { removeEventListener('beforeunload', bkSaida); }
    BK = null; prog.el.remove();
    const ins = res.reduce((a, r) => a + r.inseridas, 0), ex = res.reduce((a, r) => a + r.existentes, 0), er = res.reduce((a, r) => a + r.erros.length, 0), us = res.find(r => r.nome == 'cm_usuarios');
    await api('/api/backup/registar', 'POST', { acao: 'backup_restaurar', detalhe: `${ins} restaurados, ${ex} já existiam, ${er} erros` }).catch(() => { });
    ver('Restauro concluído',
      `<p><b>${ins}</b> registos foram copiados para esta base de dados.</p>` +
      (ex ? `<div class="bk-av"><b>${ex}</b> registos não foram copiados porque já existem${us && us.existentes ? ` (incluindo <b>${us.existentes}</b> conta(s) com email já registado)` : ''}.</div>` : '') +
      (er ? `<div class="bk-av" style="background:#fef2f2;border-color:#fecaca"><b>${er}</b> erro(s) durante o restauro. Veja o detalhe abaixo.</div>` : '') +
      tab(['Tabela', 'No backup', 'Copiados', 'Já existiam', 'Erros'], res.map(r => `<tr><td>${esc(BK_NOMES[r.nome] || r.nome)}</td><td>${r.total}</td><td>${r.inseridas}</td><td>${r.existentes}</td><td>${r.erros.length}</td></tr>`)) +
      res.filter(r => r.erros.length).map(r => `<p class="mu"><b>${esc(BK_NOMES[r.nome] || r.nome)}:</b> ${esc(r.erros.slice(0, 3).join(' · '))}</p>`).join(''), 'wide');
    if (CUR === 'backup') refresh();
  }
});

(() => {
  const st = document.createElement('style');
  st.textContent = `.md.vid{width:min(94vw,960px);max-width:none;max-height:94vh;overflow-y:auto}
.vp{width:100%;margin:0 auto 1rem}
.vp-box{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden}
.vp-box.v{width:min(100%,360px);aspect-ratio:9/16;max-height:72vh;margin:0 auto}
.vp-box iframe,.vp-box video{position:absolute;top:0;left:0;width:100%;height:100%;border:0;background:#000}
.vp-nt{font-size:.78rem;color:#667085;text-align:center;margin:.4rem 0 0}`;
  document.head.append(st);
})();

// <VE>
const VID_EXT = /\.(mp4|webm|ogv|ogg|mov|m4v)$/i;
const ytTempo = v => { v = String(v || ''); if (/^\d+$/.test(v)) return +v; const m = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
function videoEmbed(raw) {
  let s = String(raw || '').trim(); if (!s) return null;
  const mi = s.match(/<iframe[^>]+src=["']([^"']+)["']/i); if (mi) s = mi[1];
  if (s.startsWith('//')) s = 'https:' + s;
  if (!/^https?:\/\//i.test(s)) { if (/^[\w-]{11}$/.test(s)) s = 'https://www.youtube.com/watch?v=' + s; else return null; }
  let u; try { u = new URL(s); } catch (e) { return null; }
  const h = u.hostname.replace(/^(www|m|web)\./i, '').toLowerCase(), p = u.pathname, q = u.searchParams, fr = (src, x = {}) => ({ tipo: 'iframe', src, ...x });
  let m;
  if (/(^|\.)youtube(-nocookie)?\.com$/.test(h) || h === 'youtu.be') {
    let id = '';
    if (h === 'youtu.be') id = p.slice(1).split('/')[0];
    else if (p === '/watch') id = q.get('v') || '';
    else if ((m = p.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/))) id = m[1];
    if (/^[\w-]{11}$/.test(id)) { const t = ytTempo(q.get('t') || q.get('start')); return fr(`https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1${t > 0 ? '&start=' + t : ''}`, { vertical: /^\/shorts\//.test(p) }); }
    const list = q.get('list'); if (list && /^[\w-]+$/.test(list)) return fr(`https://www.youtube-nocookie.com/embed/videoseries?list=${list}`);
  }
  if (h === 'drive.google.com' || h === 'docs.google.com') {
    const id = (p.match(/\/file\/d\/([\w-]+)/) || [])[1] || q.get('id');
    if (id && /^[\w-]+$/.test(id)) return fr(`https://drive.google.com/file/d/${id}/preview`);
  }
  if (h === 'vimeo.com' || h === 'player.vimeo.com') { if ((m = p.match(/(\d{6,})(?:\/([a-f0-9]{8,}))?/))) return fr(`https://player.vimeo.com/video/${m[1]}${m[2] ? '?h=' + m[2] : q.get('h') ? '?h=' + q.get('h') : ''}`); }
  if (/(^|\.)facebook\.com$/.test(h) || h === 'fb.watch') return fr(`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.href)}&show_text=false`);
  if (/(^|\.)tiktok\.com$/.test(h) && (m = p.match(/\/video\/(\d+)/))) return fr(`https://www.tiktok.com/embed/v2/${m[1]}`, { vertical: true });
  if (h === 'instagram.com' && (m = p.match(/\/(p|reel|tv)\/([\w-]+)/))) return fr(`https://www.instagram.com/${m[1]}/${m[2]}/embed`, { vertical: true });
  if (h === 'dailymotion.com' && (m = p.match(/\/video\/([a-z0-9]+)/i))) return fr(`https://www.dailymotion.com/embed/video/${m[1]}`);
  if (h === 'dai.ly' && /^\/[a-z0-9]+$/i.test(p)) return fr(`https://www.dailymotion.com/embed/video/${p.slice(1)}`);
  if (h === 'loom.com' && (m = p.match(/\/(?:share|embed)\/([a-f0-9]+)/i))) return fr(`https://www.loom.com/embed/${m[1]}`);
  if (h === 'streamable.com' && (m = p.match(/^\/(?:e\/)?([a-z0-9]+)$/i))) return fr(`https://streamable.com/e/${m[1]}`);
  if (/(^|\.)dropbox\.com$/.test(h) && VID_EXT.test(p)) { const d = new URL(u.href); d.searchParams.delete('dl'); d.searchParams.set('raw', '1'); return { tipo: 'video', src: d.href }; }
  if (VID_EXT.test(p)) return { tipo: 'video', src: u.href };
  return fr(u.href, { generico: true }); // qualquer outro link: tenta em iframe
}
// </VE>
function videoHtml(v) {
  if (!v) return '';
  const a = esc(v.src);
  const inner = v.tipo === 'video'
    ? `<video src="${a}" controls playsinline preload="metadata"></video>`
    : `<iframe src="${a}" title="Vídeo" loading="lazy" allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"${v.generico ? ' sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"' : ''}></iframe>`;
  return `<div class="vp"><div class="vp-box${v.vertical ? ' v' : ''}">${inner}</div>${v.generico ? '<p class="vp-nt">Se o vídeo não carregar, abra o link numa nova aba.</p>' : ''}</div>`;
}

function abrirItem(x, k) {
  const v = videoEmbed(x.link), seguro = /^https?:\/\//i.test(String(x.link || '').trim());
  const el = modal(`<h3>${esc(x.titulo)}</h3>${videoHtml(v)}<p style="white-space:pre-wrap">${esc(x.descricao)}</p>${seguro ? `<p><a href="${esc(x.link)}" target="_blank" rel="noopener">${v ? ic('external-link-line') + ' Abrir em nova aba' : esc(x.link)}</a></p>` : (x.link ? `<p>${esc(x.link)}</p>` : '')}<button class="btn l" id="cp">${ic('file-copy-line')} Copiar</button>` + (R == 'ALU' && ['exercicios', 'exames', 'trabalhos', 'avaliacoes'].includes(k) ? `<br><br>${B('entregar', x.id, 'Submeter resposta', '', `data-k="${k}"`)}` : ''), v ? 'vid' : '');
  el.querySelector('#cp').onclick = () => { navigator.clipboard.writeText(`${x.titulo}\n${x.descricao}\n${x.link || ''}`).then(() => msg('Copiado')).catch(() => msg('Não foi possível copiar')); };
}

ACT.addc = d => form('Adicionar', [{ id: 'titulo', l: 'Título' }, { id: 'descricao', l: 'Descrição', t: 'textarea' }, { id: 'link', l: 'Link do vídeo ou material (YouTube, Google Drive, Vimeo, MP4, etc.)' }, { id: 'visivel', l: 'Visível para os alunos', t: 'select', o: [['true', 'Sim'], ['false', 'Não']] }], async v => { await api(`/api/turmas/${SALA.t.id}/conteudo`, 'POST', { ...v, lista: d.id, visivel: v.visivel == 'true' }); await sala(SALA.t.id); });
