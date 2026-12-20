# Plataforma CM-CETROPROHC

Sistema de Gestão Web completo desenvolvido sob medida para a administração de cursos, inscrições, finanças, carteiras de pagamento, emissão de certificados e gestão de utilizadores.

---

## Informações do Projeto e Entrega

* **Desenvolvedor:** Abdul Faquir
* **Contacto / WhatsApp:** +258 87 352 0333
* **Arquitetura:** Full-Stack Web Application

---

## Tecnologias Utilizadas

* **Back-end:** Node.js, Express.js
* **Base de Dados:** PostgreSQL (Neon ou Vercel Postgres) com ORM Sequelize
* **Front-end:** HTML5, CSS3, JavaScript
* **Autenticação & Segurança:** JSON Web Tokens (`JWT`), hash de senhas
* **Infraestrutura & Deploy:** Vercel Serverless Functions (`vercel.json`)

---

## Estrutura de Ficheiros do Projeto

```text
├── public/                 # Interface do utilizador (Front-end)
│   ├── admin.html          # Painel da Direção Geral
│   ├── auth.html           # Login, registo e recuperação de senha
│   ├── index.html          # Página inicial / Portal público
│   ├── painel.html         # Painel dos restantes perfis (aluno, formador, etc.)
│   ├── painel.js           # Lógica do painel (inclui Backup e restauro)
│   ├── validar.html        # Validação pública de certificados
│   ├── style.css           # Folha de estilos principal
│   └── logo.jpg            # Logótipo oficial
├── .gitignore              # Ficheiros ignorados pelo Git
├── app.js                  # Servidor Express e rotas base
├── db.js                   # Ligação e modelos do PostgreSQL
├── routes2.js              # Rotas da API (módulo 2)
├── routes3.js              # Rotas da API (módulo 3)
├── routes_backup.js        # Rotas de backup e restauro de dados
├── package.json            # Dependências do projeto
├── vercel.json             # Configuração de rotas e build para a Vercel
└── README.md               # Esta documentação
```

---

## Parte 1: Instalar o projeto na sua máquina

**Pré-requisitos**

* **Node.js** versão 18 ou superior (descarregue a versão LTS em [nodejs.org](https://nodejs.org)). Para confirmar a instalação:
  ```bash
  node -v
  npm -v
  ```
* Uma conta gratuita na **Vercel** ([vercel.com](https://vercel.com)) e outra na **Neon** ([neon.tech](https://neon.tech)).
* A pasta com o código-fonte do projeto (descompactada ou clonada).

**Passos**

1. Abra o terminal (PowerShell, CMD ou Terminal) **dentro da pasta do projeto**:
   ```bash
   cd caminho/para/a/pasta-do-projeto
   ```
2. Instale as dependências:
   ```bash
   npm install
   ```

---

## Parte 2: Criar a Base de Dados (Neon)

O projeto usa PostgreSQL com tabelas de prefixo `cm_` (por exemplo `cm_usuarios`, `cm_cursos`). As tabelas são **criadas automaticamente** quando a aplicação arranca pela primeira vez com uma base de dados vazia.

1. Aceda a [neon.tech](https://neon.tech) e crie uma conta.
2. Clique em **New Project** (por exemplo, `cm-plataforma-db`) e escolha a região mais próxima.
3. No Dashboard, copie a **Connection String**. Tem este formato:
   ```text
   postgresql://usuario:senha@ep-nome-do-host.region.aws.neon.tech/neondb?sslmode=require
   ```
4. Guarde esta URL. Ela será o valor de `DATABASE_URL`.

> **Importante:** para restaurar dados de um backup (Parte 5), a base de dados deve estar **vazia**.

---

## Parte 3: Variáveis de Ambiente

| Variável | Descrição | Exemplo |
| :--- | :--- | :--- |
| `DATABASE_URL` | String de conexão do PostgreSQL | `postgresql://user:pass@host/db?sslmode=require` |
| `JWT_SECRET` | Chave secreta longa para assinar os logins | *(gerar como indicado abaixo)* |
| `NODE_ENV` | Ambiente de execução | `production` |
| `PORT` | Porta local (só para testes na sua máquina) | `3000` |

Para gerar um `JWT_SECRET` forte, execute no terminal:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Copie o resultado e guarde-o num local seguro. **Se mudar o `JWT_SECRET` mais tarde, todos os utilizadores terão de entrar de novo.**

### Testar localmente (opcional)

Crie um ficheiro `.env` na raiz do projeto:

```env
DATABASE_URL=postgresql://usuario:senha@host/neondb?sslmode=require
JWT_SECRET=a_sua_chave_gerada
PORT=3000
```

Depois execute:

```bash
node app.js
```

Abra `http://localhost:3000`. O ficheiro `.env` nunca deve ser enviado para o GitHub nem partilhado.

---

## Parte 4: Publicar na Vercel com a Vercel CLI (sem Git)

Este método envia o código diretamente da sua máquina para a Vercel, sem precisar de GitHub.

### Passo 1: Instalar a Vercel CLI

```bash
npm install -g vercel
```

Confirme:

```bash
vercel --version
```

### Passo 2: Iniciar sessão

```bash
vercel login
```

Escolha o método de login (email, GitHub, etc.) e conclua a confirmação no navegador.

### Passo 3: Criar e ligar o projeto

Dentro da pasta do projeto, execute:

```bash
vercel
```

Responda às perguntas assim:

| Pergunta | Resposta |
| :--- | :--- |
| Set up and deploy? | `Y` |
| Which scope? | A sua conta |
| Link to existing project? | `N` |
| What's your project's name? | por exemplo `cm-plataforma` |
| In which directory is your code located? | `./` (Enter) |
| Want to modify these settings? | `N` |

Este primeiro envio cria o projeto na Vercel. Ainda **não** o use, porque faltam as variáveis de ambiente.

### Passo 4: Adicionar as variáveis de ambiente

Execute cada comando e, quando pedir o valor, cole-o e carregue em Enter:

```bash
vercel env add DATABASE_URL production
vercel env add JWT_SECRET production
vercel env add NODE_ENV production
```

* `DATABASE_URL`: cole a Connection String do Neon.
* `JWT_SECRET`: cole a chave gerada na Parte 3.
* `NODE_ENV`: escreva `production`.

Se perguntar se o valor é sensível, responda `Y`.

Para conferir o que ficou guardado:

```bash
vercel env ls
```

### Passo 5: Publicar em produção

```bash
vercel --prod
```

No fim, o terminal mostra o endereço da plataforma (por exemplo `https://cm-plataforma.vercel.app`). Abra-o no navegador.

> **Sempre que alterar o código ou as variáveis de ambiente**, volte a executar `vercel --prod` para as alterações entrarem em vigor.

### Passo 6 (opcional): Domínio próprio

Na Vercel, abra o projeto, vá a **Settings → Domains** e adicione o domínio (`.co.mz`, `.com`, etc.). Siga as instruções de DNS indicadas. Também pode usar a CLI:

```bash
vercel domains add o-seu-dominio.com
```

---

## Parte 5: Primeiro acesso e restauro dos dados

Esta parte explica como **copiar todos os dados da plataforma antiga para a nova** (nova conta Vercel/Neon do cliente), usando o ficheiro de backup `.json`.

### 5.1 Como fazer o backup (na plataforma atual)

1. Entre como **Direção Geral** (administrador).
2. No menu, abra **Backup e restauro**.
3. Clique em **Gerar backup (JSON)**. Aguarde até terminar.
4. O navegador descarrega um ficheiro com o nome `backup-cm-cetroprohc-AAAA-MM-DD-HH-MM-SS.json`.

> **Guarde este ficheiro num local seguro.** Contém todos os dados da plataforma: contas, senhas (cifradas), documentos de alunos, pagamentos, etc. Não o partilhe nem o envie por canais públicos. Recomenda-se fazer um backup novo regularmente (por exemplo, semanalmente).

### 5.2 Como restaurar numa plataforma nova (passo a passo)

**Antes de começar**, confirme que a nova plataforma está publicada (Parte 4) e ligada a uma base de dados **vazia** (Parte 2).

1. Abra o endereço da nova plataforma e vá à página de registo (`/auth.html`).
2. **Crie a conta de administrador.** Numa base de dados vazia, o **primeiro utilizador registado torna-se automaticamente a Direção Geral (administrador)**.
   * **Não crie nenhuma outra conta antes do restauro.**
3. Entre com essa conta e abra o painel da Direção Geral.
4. No menu, clique em **Backup e restauro**.
5. Em **Restaurar dados**, clique em **Escolher ficheiro e restaurar** e selecione o ficheiro `.json` do backup.
6. Confira o resumo apresentado (data do backup e número de registos por tabela) e clique em **Restaurar agora**.
7. Aguarde a barra de progresso terminar. **Não feche a janela nem o navegador durante o processo.**
8. Leia o **relatório final**: mostra, por tabela, quantos registos foram copiados, quantos já existiam e se houve erros.

### 5.3 O que é restaurado

Utilizadores, cursos e preços, turmas (mensagens, aulas, materiais, exercícios, exames e notas), inscrições e pagamentos, carteiras, produtos, pedidos, cupões, campanhas, leads, pedidos de suporte, configuração da página inicial e histórico de auditoria.

### 5.4 Regras importantes do restauro

* **Registos que já existem não são alterados nem duplicados.** Um registo é ignorado se o mesmo ID já existir ou se o email (utilizadores), o código do cupão ou o código da campanha já estiverem registados. O relatório final indica quantos não foram copiados por esse motivo.
* **A conta do administrador do backup não é copiada**, porque a conta de administrador da nova plataforma (criada no passo 2) já ocupa esse lugar. Tudo o que pertencia ao administrador antigo (cursos, carteiras, produtos, campanhas, etc.) fica automaticamente associado ao novo administrador.
* **Depois do restauro, entre sempre com o email e a senha da conta nova** de administrador. Os restantes utilizadores (coordenadores, formadores, financeiro, secretaria, marketing e alunos) mantêm os seus emails e as suas senhas originais.
* A configuração da página inicial (cores, textos e imagens) é atualizada com a do backup.
* O restauro pode ser repetido com segurança: o que já foi copiado é simplesmente ignorado.
* Se aparecerem erros no relatório, guarde o texto e contacte o suporte.

### 5.5 Restaurar numa plataforma que já está em uso

Também é possível restaurar o mesmo ficheiro numa plataforma que já tem dados (por exemplo, para recuperar registos apagados). Os registos existentes mantêm-se; só são acrescentados os que faltam. Nesse caso, os registos ignorados são os que coincidem em ID, email ou código.

---

## Atualizar a plataforma depois de alterar o código

1. Guarde as alterações nos ficheiros.
2. No terminal, dentro da pasta do projeto:
   ```bash
   npm install
   vercel --prod
   ```

Para ver o registo (logs) de erros da plataforma publicada:

```bash
vercel logs https://o-seu-endereco.vercel.app
```

---

## Problemas Frequentes

| Sintoma | Causa provável | Solução |
| :--- | :--- | :--- |
| `Falha ao iniciar` nos logs | `DATABASE_URL` incorreta ou em falta | Confira com `vercel env ls`, corrija e volte a executar `vercel --prod` |
| Todos os utilizadores perdem a sessão | `JWT_SECRET` foi alterado | Normal: basta entrar de novo |
| `Rota não encontrada` ao abrir Backup e restauro | `routes_backup.js` não está carregado no `app.js` | Confirme a linha `require("./routes_backup")(app, { guard, wrap, log });` **antes** do bloco `app.use("/api", ...404...)` e volte a publicar |
| Menu "Backup e restauro" não aparece | Só existe para a Direção Geral | Entre com a conta de administrador |
| Restauro mostra muitos registos "já existem" | A base de dados já tinha dados | Esperado; use uma base vazia para uma migração completa |
| Aviso `SECURITY WARNING: The SSL modes...` | Aviso informativo do driver PostgreSQL | Pode ser ignorado |
| Comando `vercel` não reconhecido | CLI não instalada ou terminal antigo | `npm install -g vercel` e abra um novo terminal |

---

## Serviços Externos

O envio de emails (recuperação de senha, convites, avisos) e o carregamento de imagens usam serviços externos configurados no código (`MAIL_API` em `app.js` e `API_IMG` em `public/painel.js`). Para usar serviços próprios, altere esses endereços e volte a publicar com `vercel --prod`.

---

## Suporte Técnico e Novas Versões

Para suporte técnico, manutenção, configuração de domínio próprio ou solicitação de novas funcionalidades (Versão 2.0+ mediante novo briefing, que pode resultar em novos ajustes de preços):

* **Desenvolvedor:** Abdul Faquir
* **Telefone / WhatsApp:** +258 87 352 0333
