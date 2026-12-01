# Plataforma CM-CETROPROHC

Sistema de Gestão Web completo desenvolvido sob medida para a administração de cursos, inscrições, finanças, carteiras de pagamento, emissão de certificados e gestão de utilizadores.

---

##  Informações do Projeto e Entrega

* **Desenvolvedor:** Abdul Faquir
* **Contacto / WhatsApp:** +258 87 352 0333
* **Arquitetura:** Full-Stack Web Application 

---

##  Tecnologias Utilizadas

* **Back-end:** Node.js, Express.js
* **Base de Dados:** PostgreSQL (Cloud / Neon Tech ou Vercel Postgres) com ORM Sequelize
* **Front-end:** HTML5, CSS3, JavaScript
* **Autenticação & Segurança:** JSON Web Tokens (`JWT`), Hash de Senhas
* **Infraestrutura & Deploy:** Vercel Serverless Functions (`vercel.json`)

---

## 📂 Estrutura de Arquivos do Projeto

```text
├── public/                 # Interface do utilizador (Front-end)
│   ├── admin.html          # Painel administrativo e de gestão
│   ├── auth.html           # Páginas de login, registo e recuperação de senha
│   ├── index.html          # Página inicial / Portal público
│   ├── painel.html         # Painel do utilizador / aluno
│   ├── painel.js           # Lógica de integração com a API no painel
│   ├── validar.html        # Página pública de validação de certificados/documentos
│   ├── style.css           # Folha de estilos principal
│   └── logo.jpg            # Logótipo oficial da plataforma
├── .gitignore              # Ficheiros ignorados pelo Git
├── app.js                  # Ficheiro principal do servidor Express e rotas base
├── db.js                   # Configuração e ligação com o PostgreSQL
├── routes2.js              # Módulo secundário de rotas da API
├── routes3.js              # Módulo terciário de rotas da API
├── package.json            # Dependências e scripts do projeto Node.js
├── vercel.json             # Configurações de roteamento e build para a Vercel
└── README.md               # Documentação oficial do projeto
```

---

## Instalação e Execução Local

Para correr o projeto na sua máquina local para testes ou manutenção:

1. **Clonar o repositório:**
   ```bash
   git clone https://github.com/abdulfaquir03/nome-do-repositorio.git
   cd seu-repositorio
   ```

2. **Instalar as dependências:**
   ```bash
   npm install
   ```

3. **Configurar as Variáveis de Ambiente:**
   Crie um ficheiro `.env` na raiz do projeto (baseado nas variáveis descritas na secção abaixo) e preencha com os seus dados.

4. **Iniciar o servidor:**
   ```bash
   node app.js
   ```
   *(Ou `npm start`, caso configurado no `package.json`)*. O servidor ficará disponível em `http://localhost:3000`.

---

## 🗄️ Passo a Passo: Criação da Base de Dados (PostgreSQL)

Este projeto utiliza **PostgreSQL** com o prefixo de tabelas `cm_` (ex: `cm_usuarios`, `cm_cursos`, `cm_carteiras`). Recomenda-se o uso do **Neon.tech** ou **Supabase** para hospedar a base de dados gratuitamente/escalavelmente na nuvem:

1. Aceda a [neon.tech](https://neon.tech) (ou ao painel **Storage** dentro da própria Vercel) e crie uma conta.
2. Crie um **Novo Projeto** (ex: `cm-plataforma-db`) e selecione a região mais próxima.
3. No painel principal (Dashboard), copie a **Connection String** (URL de ligação do PostgreSQL). Ela terá um formato semelhante a:
   ```text
   postgresql://usuario:senha@ep-nome-do-host.region.aws.neon.tech/neondb?sslmode=require
   ```
4. Guarde esta URL, pois será utilizada na variável `DATABASE_URL`.
5. *(Nota: Ao iniciar a aplicação pela primeira vez com a ligação configurada, o Sequelize/script de inicialização irá estruturar as tabelas necessárias, ou poderá importar o backup SQL diretamente pelo SQL Editor do Neon).*

---

## 🔐 Variáveis de Ambiente Necessárias

Para que a plataforma funcione corretamente (tanto localmente no `.env` quanto em produção na Vercel), configure as seguintes variáveis:

| Variável | Descrição | Exemplo |
| :--- | :--- | :--- |
| `DATABASE_URL` | String de conexão completa do PostgreSQL | `postgresql://user:pass@host/db?sslmode=require` |
| `JWT_SECRET` | Chave secreta forte para assinar os tokens de login | `sua_chave_super_secreta_e_longa_2026` |
| `PORT` | Porta onde o servidor vai rodar localmente | `3000` |
| `NODE_ENV` | Ambiente de execução da aplicação | `production` |

*(Caso utilize serviços adicionais de envio de e-mails ou upload de imagens como ImgBB/Cloudinary no seu código, adicione também as respetivas chaves como `EMAIL_USER`, `EMAIL_PASS` ou `IMGBB_API_KEY`).*

---

## ☁️ Passo a Passo: Hospedagem na Vercel

O projeto já inclui o ficheiro `vercel.json` otimizado para transformar o servidor Express em Serverless Functions na Vercel. Siga os passos abaixo para colocar no ar:

### Passo 1: Enviar o código para o GitHub
1. Certifique-se de que o ficheiro `.env` e a pasta `node_modules` estão listados dentro do `.gitignore`.
2. Crie um repositório privado ou público no seu **GitHub**.
3. No terminal da pasta do projeto, execute:
   ```bash
   git init
   git add .
   git commit -m "Deploy inicial - Plataforma CM v1.0"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/NOME_DO_REPO.git
   git push -u origin main
   ```

### Passo 2: Importar na Vercel
1. Aceda a [vercel.com](https://vercel.com) e faça login com a sua conta do **GitHub**.
2. Clique em **"Add New..."** ➔ **"Project"**.
3. Encontre o repositório da Plataforma CM na lista e clique em **"Import"**.

### Passo 3: Configurar as Variáveis de Ambiente na Vercel
1. Antes de clicar em "Deploy", abra a secção **Environment Variables**.
2. Adicione uma por uma:
   * **Name:** `DATABASE_URL` | **Value:** *(Cole a URL do PostgreSQL)* ➔ Clique em **Add**.
   * **Name:** `JWT_SECRET` | **Value:** *(Digite uma senha secreta forte)* ➔ Clique em **Add**.
   * *(Adicione outras variáveis caso o seu projeto utilize e-mail ou API de imagens).*

### Passo 4: Finalizar o Deploy
1. Clique no botão **"Deploy"**.
2. Aguarde cerca de 1 a 2 minutos enquanto a Vercel instala as dependências e constrói a aplicação.
3. Assim que aparecer a tela de parabéns, a sua plataforma estará online e acessível através do link gerado pela Vercel (ou pelo seu domínio personalizado `.co.mz` / `.com` configurado na aba **Settings ➔ Domains**).

---

## 📞 Suporte Técnico e Novas Versões

Para suporte técnico, manutenção, ativação de serviços de armazenamento de imagens, configuração de domínio próprio ou solicitação de novas funcionalidades (Versão 2.0+ mediante novo Briefing Que podem resultar em novos ajustes de preços):

* **Desenvolvedor:** Abdul Faquir
* **Telefone / WhatsApp:** +258 87 352 0333
