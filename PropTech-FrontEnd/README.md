# PropTech — Frontend

Este é o **site** do PropTech, o Gestor de Manutenção de Condomínios (Projeto Integrador — Senac RJ). Ele é a parte que a
pessoa vê e clica no navegador. Tem duas áreas no mesmo endereço:

- **Painel do síndico:** cadastros (blocos, imóveis, moradores, relações, usuários), financeiro e serviços.
- **Portal do Morador:** o morador vê o próprio imóvel, cobranças, reservas, ocorrências e avisos.

O site **não guarda dados**: ele pede tudo a um servidor (a API) e mostra o resultado na tela.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4.

## Para começar rápido

Este pacote reúne o frontend e a API em `backend/servicos/`. Para iniciar a aplicação integrada com Docker Compose 2.20 ou superior:

1. Extraia o ZIP. Na raiz, copie `backend/servicos/.env.example` para `backend/servicos/.env`. No PowerShell, use `Copy-Item` para copiar o arquivo.
2. Inicie o MS Moradores na porta 7522 e configure no arquivo do backend o mesmo `JWT_SECRET` usado por ele. O MS Moradores precisa aceitar conexões vindas dos contêineres. Se estiver em outro endereço, defina `CONTAINER_MORADOR_TARGET` no ambiente do Compose.
3. Na raiz, execute:

   ```sh
   docker compose --env-file backend/servicos/.env -f docker-compose.yml -f compose.integracao.yml up -d --build --wait
   ```

4. Abra <http://localhost:7520> e entre com uma conta de Moradores. O Swagger da API de Serviços fica em <http://localhost:7524/condominio/servicos/docs>. O MySQL local começa sem cadastros de Serviços. As contas de acesso continuam no MS Moradores.

O frontend chama o backend pelo mesmo endereço do site. Neste Compose, o servidor Next encaminha Serviços ao contêiner `api:7524`. O serviço Financeiro pode ser configurado separadamente em `CONTAINER_FINANCEIRO_TARGET` para usar as telas financeiras. As credenciais de banco e a chave JWT ficam no backend. O ambiente de desenvolvimento com recarga automática está descrito na seção 3.

## Conceitos que ajudam a ler este README

| Termo | O que significa aqui |
|---|---|
| **Frontend** | O site que roda no navegador. Este repositório |
| **Backend / API** | O servidor que guarda os dados e aplica as regras. O frontend só conversa com ele |
| **Gateway** | A "portaria": recebe todas as chamadas do site e as encaminha ao serviço certo |
| **Microsserviço** | Uma API pequena com uma responsabilidade (Moradores, Financeiro, Serviços) |
| **JWT / token** | Comprovante de login, enviado em toda chamada protegida |
| **Refresh token** | Comprovante de uso único que permite renovar o token sem digitar a senha de novo |
| **Perfil** | O papel da conta: `SINDICO` (administra) ou `MORADOR` (só vê o que é dele) |
| **Build** | A "montagem" do site para publicação. Algumas variáveis só são lidas nessa hora |
| **Docker / Jenkins** | Docker empacota o site num container; o Jenkins faz isso e publica sozinho no servidor |

---

## Sumário

1. [Como o sistema se encaixa](#1-como-o-sistema-se-encaixa)
2. [Origem dos dados](#2-origem-dos-dados)
3. [Rodar na sua máquina (passo a passo)](#3-rodar-na-sua-máquina-passo-a-passo)
4. [Variáveis de ambiente](#4-variáveis-de-ambiente)
5. [Como testar (roteiro de 5 minutos)](#5-como-testar-roteiro-de-5-minutos)
6. [Rodar com Docker](#6-rodar-com-docker)
7. [Publicar no servidor (Jenkins)](#7-publicar-no-servidor-jenkins)
8. [Comandos úteis](#8-comandos-úteis)
9. [Estrutura do código](#9-estrutura-do-código)
10. [Como funciona por dentro](#10-como-funciona-por-dentro)
11. [Problemas comuns](#11-problemas-comuns)

---

## 1. Como o sistema se encaixa

O frontend **não fala direto** com o backend. Toda chamada à API passa pelo **gateway** do projeto:

```
Navegador
   │  http://academico3.rj.senac.br/condominio ............ este frontend  (porta 7520)
   │
   ├─► /condominio/gateway/morador/...    ──► Gateway (7521) ──► MS Moradores (7522)
   │
   ├─► /condominio/gateway/financeiro/... ──► Gateway (7521) ──► MS Financeiro (7523)
   └─► /condominio/gateway/servicos/...    ──► Gateway (7521) ──► MS Serviços (7524)
```

Pontos importantes:

- **O site fica num subcaminho** (`/condominio`), por isso existe a variável `NEXT_PUBLIC_BASE_PATH`.
- **O proxy do servidor retira `/condominio`** antes de repassar ao container; o `next.config.ts` trata isso com
  *rewrites* que devolvem o prefixo (a porta usada vem de `PORT`, 7520 por padrão). Funciona com ou sem retirada do
  prefixo.
- **O navegador chama caminhos relativos** sob `/condominio/gateway/`, no mesmo
  endereço do site. Por isso não há problema de CORS.
- **O login é feito no MS Moradores.** O mesmo token (JWT) é enviado aos serviços Financeiro e Serviços, que o validam com o mesmo
  `JWT_SECRET`.
- **O gateway precisa repassar** o header `Authorization`, os métodos `PATCH`/`DELETE` e os corpos de erro (400/401/403)
  **sem alterar**. Se ele não fizer isso, o front falha em produção mesmo estando tudo certo no código. Para a renovação da
  sessão, o gateway também precisa liberar `POST /auth/refresh` e `POST /auth/logout` como rotas públicas do MS Moradores.

Repositórios do projeto:
[Backend — MS Moradores](https://github.com/BeSenna/Moradores-Proptech) ·
[Gateway](https://github.com/BeSenna/Gateway-Proptech) ·
[Backend — MS Financeiro](https://github.com/Mathias-byte/TecWeb2Ava1) · [Backend — MS Serviços](backend/servicos/README.md).

## 2. Origem dos dados

| Módulo | De onde vêm os dados |
|---|---|
| Login, Blocos, Imóveis, Moradores, Relação (vínculos), Usuários | **API real**: MS Moradores, via gateway |
| Portal do Morador → "Meu Imóvel" | **API real** |
| Financeiro (cobranças, boletos, pagamentos, despesas, receitas) e Portal do Morador → "Financeiro" | **API real**: MS Financeiro, via gateway |
| Serviços (áreas comuns, reservas, ocorrências, manutenções, avisos) | **API de Serviços**, com persistência no MySQL. O painel e o portal compartilham os dados permitidos ao respectivo perfil. |

As listagens de Serviços carregam os registros do MySQL. O primeiro acesso mostra o banco vazio. Para iniciar a demonstração, cadastre uma área comum com a conta de síndico.

No Financeiro, o síndico gerencia tudo; o **morador só consulta** as cobranças, boletos e pagamentos do(s) imóvel(is)
dele. Registrar um pagamento atualiza sozinho a situação da cobrança. "Excluir" nunca apaga: o registro fica inativo.

---

## 3. Rodar na sua máquina (passo a passo)

### Pré-requisitos

- **Node.js 20.9 ou mais novo** (o projeto foi testado com 22; o Docker usa o 22). Confira: `node -v`.
- **Git**.
- O **MS Moradores rodando** na porta **7522** (veja o README do backend). Sem ele, o login não funciona.
- Para usar o Financeiro, o **MS Financeiro** também precisa estar no ar, na porta **7523**.

### Passo 1 — Suba o backend

No repositório do backend (outro terminal), siga o README dele. O caminho mais curto, com o Infisical:

```bash
npm run start:dev
```

Espere aparecer `MS Moradores rodando em http://localhost:7522`. Anote a senha do síndico (`ADMIN_SENHA`, definida no
Infisical ou no `.env` do backend).

### Passo 2 — Inicie Serviços e instale o frontend

Na raiz do ZIP extraído, copie `backend/servicos/.env.example` para `backend/servicos/.env`. Ajuste `JWT_SECRET` para o valor do MS Moradores e execute:

```sh
docker compose --env-file backend/servicos/.env -f backend/servicos/docker-compose.yml up -d --build --wait
npm ci
```

### Passo 3 — Crie o arquivo de configuração local

```bash
cp .env.example .env.local
```

O `.env.local` já vem pronto para desenvolvimento (veja [Variáveis de ambiente](#4-variáveis-de-ambiente)). Esse arquivo
**não vai para o Git**.

### Passo 4 — Rode

```bash
npm run dev
```

Abra <http://localhost:3000/> (a raiz do site é a tela de login; `/login` só redireciona para ela). Depois de entrar, o
síndico vai para `/dashboard` e o morador para `/portal`. Use **`localhost`** (e não `127.0.0.1`): em desenvolvimento o
Next.js pode bloquear a página aberta por outro endereço.

> Em desenvolvimento, o próprio Next.js faz o papel do gateway: ele encaminha `/condominio/gateway/morador/*` para o
> MS Moradores em `http://localhost:7522` (`API_PROXY_TARGET`) e `/condominio/gateway/financeiro/*` para o MS Financeiro
> em `http://localhost:7523` (`FINANCEIRO_PROXY_TARGET`). Por isso os dois backends têm que estar no ar para usar o
> Financeiro. Serviços usa `SERVICOS_PROXY_TARGET` e a porta 7524.

### Passo 5 — Entre

Informe usuário e senha e clique em **Entrar**. O botão é um só: o sistema reconhece o perfil pela conta e abre a área
certa.

- **Síndico:** usuário `admin` e a `ADMIN_SENHA` do backend → cai no painel.
- **Morador:** a conta criada pelo síndico (veja a [seção 5](#5-como-testar-roteiro-de-5-minutos)) → cai no Portal do
  Morador.

---

## 4. Variáveis de ambiente

O frontend **não tem segredos**. As variáveis `NEXT_PUBLIC_*` são gravadas no JavaScript que o navegador baixa, então
qualquer pessoa pode vê-las. **Não use o Infisical para o frontend** e nunca coloque senha ou token nele.

| Variável | Para que serve | Desenvolvimento | Produção |
|---|---|---|---|
| `NEXT_PUBLIC_BASE_PATH` | Subcaminho onde o site é publicado | vazio | `/condominio` |
| `NEXT_PUBLIC_API_URL` | Base da API do MS Moradores **como o navegador a enxerga** (via gateway) | `/condominio/gateway/morador` | `/condominio/gateway/morador` |
| `NEXT_PUBLIC_FINANCEIRO_API_URL` | Base da API do Financeiro **como o navegador a enxerga** (via gateway) | `/condominio/gateway/financeiro` | `/condominio/gateway/financeiro` |
| `NEXT_PUBLIC_SERVICOS_API_URL` | Base pública de Serviços | `/condominio/gateway/servicos` | `/condominio/gateway/servicos` |
| `SERVICOS_PROXY_TARGET` | Destino de Serviços para o proxy local do Next | `http://localhost:7524` | configurado pelo gateway |
| `API_PROXY_TARGET` | Só no `npm run dev`: endereço do MS Moradores para onde o Next encaminha as chamadas | `http://localhost:7522` | *(não usar)* |
| `FINANCEIRO_PROXY_TARGET` | Só no `npm run dev`: endereço do MS Financeiro | `http://localhost:7523` | *(não usar)* |

Duas regras importantes:

1. **`NEXT_PUBLIC_*` são lidas no build.** Se mudar o valor, é preciso gerar o build de novo (`npm run dev` reinicia
   sozinho; no Docker, rode `docker compose up -d --build`).
2. **Com `NEXT_PUBLIC_BASE_PATH=/condominio`, o site passa a responder em `/condominio/...`** (por exemplo
   `http://localhost:3000/condominio`). Em desenvolvimento deixe vazio para usar `http://localhost:3000/`.

Em produção, quem define essas variáveis é o pipeline do Jenkins (veja a [seção 7](#7-publicar-no-servidor-jenkins)), e
não um arquivo `.env`.

---

## 5. Como testar (roteiro de 5 minutos)

Com o backend e o frontend no ar:

1. Entre como **síndico**.
2. **Blocos → Novo:** crie um bloco (ex.: "Bloco A").
3. **Imóveis → Novo:** crie um imóvel no bloco (ex.: apartamento 101).
4. **Moradores → Novo:** cadastre um morador. O **CPF precisa ser válido**: o formulário confere os dígitos
   verificadores, e o backend também.
   - Use, por exemplo, `529.982.247-25` (válido).
   - `111.111.111-11` e `529.982.247-24` são recusados.
5. **Relação → Nova relação:** ligue o morador ao imóvel (tipo Proprietário, data de início) e ative **"Conceder acesso
   ao Portal do Morador"**. Informe um login e uma senha que siga a [política de senha](#10-como-funciona-por-dentro)
   (8 a 16 caracteres, com maiúscula, minúscula, número e caractere especial, ex.: `Senha@1234`). Isso cria a conta do
   morador já vinculada.

   > **Alternativa:** se a relação já existe sem login, vá em **Usuários → Novo**, escolha o perfil **MORADOR**,
   > selecione a relação no campo **Relação** e defina login e senha. A relação precisa estar ativa e sem conta. A
   > ligação só é feita **na criação** da conta.
6. Saia (botão **Sair**, no canto inferior do menu lateral) e entre com essa conta, na mesma tela de login.
7. No portal, abra **Meu Imóvel**: deve aparecer o imóvel que você vinculou.
8. Como morador, tente abrir uma URL do painel do síndico (ex.: `/blocos`): você é redirecionado. O morador só enxerga os
   próprios dados.

### Conferir a integração de Serviços

1. Como síndico, cadastre uma área comum ativa em **Áreas Comuns**.
2. Em outra sessão, entre como morador. Em **Minhas Reservas**, solicite um horário para a área cadastrada.
3. Volte à conta de síndico, abra **Reservas** e confirme a solicitação. Atualize a lista do morador para ver a mudança.
4. Abra uma ocorrência no portal e registre uma manutenção relacionada no painel do síndico.
5. Publique um aviso ativo como síndico e consulte o mural do morador. O backend filtra a validade e a autoria em cada consulta.

---

## 6. Rodar com Docker

Útil para conferir se a imagem gera e sobe, como acontece no servidor.

```bash
docker compose up -d --build
```

- O site responde em <http://localhost:7520/> (com o `BASE_PATH` vazio).
- Para simular o servidor, que usa o subcaminho:
  ```bash
  NEXT_PUBLIC_BASE_PATH=/condominio docker compose up -d --build
  ```
  e abra <http://localhost:7520/condominio>.
- Para parar e remover: `docker compose down`.

O Compose padrão da raiz publica o frontend para uso com o gateway do ambiente. Para executar o frontend junto com Serviços e MySQL localmente, use o comando da seção **Para começar rápido**.

> Não rode esse comando com `npx infisical run ...`: o frontend não está ligado a nenhum projeto do Infisical e também
> não precisa de segredos. O erro `Please either run infisical init to connect to a project…` aparece por esse motivo.

---

## 7. Publicar no servidor (Jenkins)

O **Jenkins** é o robô que publica o site sozinho. O repositório tem **dois pipelines com o mesmo fluxo**:

| Arquivo | Agente | Comandos |
|---|---|---|
| `JenkinsfileLinux` | Linux — **é o usado no servidor** | `sh` |
| `Jenkinsfile` | Windows | `bat` |

### O que o administrador do Jenkins precisa configurar

1. Criar um job do tipo **Pipeline**, com definição **"Pipeline script from SCM"** (Git).
2. Configure o repositório e a branch que contêm esta versão integrada. O pipeline utiliza o checkout configurado no job.
3. **Script Path:** `JenkinsfileLinux` (o padrão do Jenkins é `Jenkinsfile`, que é a versão Windows).
4. **Não é preciso criar credencial nenhuma** (o front não tem segredos).
5. Rodar **"Construir agora"**.

### O que o pipeline faz

1. Baixa a revisão configurada no job.
2. `docker compose config`: valida o `docker-compose.yml`.
3. `docker compose build`: gera a imagem (aqui as variáveis `NEXT_PUBLIC_*` são gravadas).
4. `docker compose up -d --force-recreate`: sobe o container `proptech-frontend` na porta **7520**.
5. Confere se o container está rodando e se `/condominio` responde (por até 30 s).

No Console Output, procure: `Container em execução.` e `Frontend respondendo.`. Se a última etapa ficar **amarela**, o
container subiu mas a página não respondeu a tempo: veja o `docker logs` que aparece no fim do log.

As variáveis (`NEXT_PUBLIC_BASE_PATH=/condominio`, `NEXT_PUBLIC_API_URL=/condominio/gateway/morador` e
`NEXT_PUBLIC_FINANCEIRO_API_URL=/condominio/gateway/financeiro`) ficam no bloco `environment { }` do pipeline. Para mudar,
edite o `Jenkinsfile`/`JenkinsfileLinux`, faça o push e rode o job de novo.

### Conferindo depois do deploy

1. Abra <http://academico3.rj.senac.br/condominio>.
2. Entre como síndico e navegue pelos cadastros.
3. Se o login falhar com erro de conexão ou 404, o problema está no **gateway** ou no backend, não no front. Confira com
   o grupo se o gateway aponta para o MS Moradores (porta 7522) e se repassa `Authorization`, `PATCH`/`DELETE` e os
   corpos de erro sem alterar.

---

## 8. Comandos úteis

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm run dev` | Servidor de desenvolvimento (porta 3000, recarrega sozinho) |
| `npm run build` | Gera o build de produção |
| `npm start` | Roda o build de produção (porta 7520; o Next avisa que o modo `standalone` prefere `node .next/standalone/server.js`, mas funciona) |
| `npm run lint` | Verifica o estilo do código |
| `npm run typecheck` | Verifica os tipos do TypeScript |
| `docker compose up -d --build` | Gera a imagem e sobe o container (porta 7520) |
| `docker compose down` | Para e remove o container |

---

## 9. Estrutura do código

O projeto segue a organização sugerida nas aulas de React: **a página coordena, os componentes apresentam e o service
comunica**.

```
src/
  app/                     rotas (App Router): login, (sindico)/, portal/; loading, error e global-error (telas de carregamento e de erro)
  auth/                    AuthContext (sessão e JWT)
  components/
    ui.tsx                 peças visuais + classes Tailwind compartilhadas
    layouts/               SindicoShell, PortalShell, RequireRole
    resource/              ResourceList / Form / Detail (genéricos, guiados por configuração)
    pages/                 Login, Overviews
    portal/                telas do Portal do Morador (uma por arquivo)
  i18n/                    idiomas (pt-BR e inglês): index.ts (t, useT, setIdioma), en.ts (dicionário), recurso.ts
  hooks/                   hooks próprios (useStatsMoradores)
  lib/                     format (CPF, datas, dinheiro), labels, senha (política de senha)
  models/                  types (formato dos dados e das configurações), sessao
  resources/               configuração de cada recurso (moradores/, financeiro/ e servicos/)
  services/                http (fetch, erros, JWT), authService, moradorService, financeiroService e servicosService (chamadas à API)
```

**Como as telas nascem.** As telas de lista, novo, detalhe e editar são **genéricas**. Cada recurso (bloco, imóvel,
morador…) é descrito por uma configuração (`ResourceConfig`): campos, colunas, filtros e como converter o formulário em
dados da API.

**Para adicionar um recurso novo:**

1. Crie o `ResourceConfig` em `src/resources/moradores/`, `src/resources/financeiro/` ou `src/resources/servicos/`.
2. Exporte no `index.ts` da pasta e inclua em `RESOURCES` (`src/resources/index.ts`).
3. As quatro telas aparecem sozinhas nas rotas `[recurso]`.

Os adaptadores implementam listagem paginada, consulta, criação, alteração e exclusão lógica. O cliente HTTP de Serviços usa o JWT da sessão e participa do mesmo fluxo de renovação de token das outras APIs.

---

## 10. Como funciona por dentro

Esta seção explica o comportamento do site, item por item. Os termos técnicos aparecem no glossário do início.

### Sessão e segurança

- **Sessão:** o login devolve um token de acesso (JWT) e um refresh token. Ficam no `localStorage` do navegador
  (`proptech.token` e `proptech.refresh`), junto com os dados do usuário (`proptech.user`). A sessão é revalidada em
  `/auth/me`. As chamadas de login, sessão e saída ficam em `src/services/authService.ts`.
- **Perfil pela conta:** não existe escolha de perfil na tela de login. A API devolve o perfil da conta, e o front só
  redireciona: síndico para o painel, morador para o portal.
- **Erro 401 e renovação automática:** o token de acesso tem vida curta (15 minutos no ambiente do grupo). Quando uma
  chamada recebe `401`, o site pede um token novo ao backend usando o refresh token (`POST /auth/refresh`) e **repete a
  chamada** sem o usuário perceber. Se várias chamadas falham ao mesmo tempo, todas esperam a **mesma** renovação (o
  refresh token é de uso único). O site só encerra a sessão e volta ao login se a renovação for recusada (refresh token
  vencido ou já usado, ou conta desativada). Uma falha passageira do servidor (5xx, gateway fora do ar) **não** derruba a
  sessão. As rotas `/auth/login`, `/auth/refresh` e `/auth/logout` nunca passam por essa renovação.
- **Erro 403:** a resposta em inglês do NestJS ("Forbidden resource") vira "Acesso negado. Você não tem permissão para esta
  ação."; se a API mandar uma mensagem própria, ela é mantida.
- **Tempo limite:** toda chamada à API é cancelada se não houver resposta em 10 s, com a mensagem "A API demorou mais de
  10 s para responder. Tente novamente." (`TIMEOUT_MS`, em `src/services/http.ts`).
- **Logout:** avisa o backend (`POST /auth/logout`, que revoga a sessão), apaga o token e a sessão e limpa o cache em
  memória de consultas (moradores, relações, blocos), para os dados do síndico não sobreviverem na aba.
- **Guarda de perfil:** as áreas do síndico e do morador só renderizam depois de a sessão ser lida no navegador (por isso
  não há erro de hidratação). Um perfil não acessa a área do outro.
- **Privacidade (LGPD):** no backend, a lista de moradores e a de relações são só do síndico. O Portal do Morador lê
  apenas o **próprio** cadastro (`GET /morador/:id` com o `moradorId` da sessão); qualquer outro id devolve 403.

### Formulários e validações

- **CPF:** o formulário confere os dígitos verificadores antes de enviar (`cpfValido`, em `src/lib/format.ts`, mesma regra
  do backend). Se estiver errado, o aviso aparece e nada é enviado à API.
- **Validação própria por campo:** `validate` em `FieldDef` (`src/models/types.ts`) roda antes do envio; a mensagem
  aparece no topo do formulário. A senha de usuário, por exemplo, segue a política de senha.
- **Política de senha:** de 8 a 16 caracteres, com letra maiúscula, minúscula, número e caractere especial
  (`src/lib/senha.ts`). É a mesma regra do backend, que é quem a garante; o front só orienta, mostrando a dica abaixo do
  campo e a mensagem do requisito que falta. Vale ao criar usuário, ao trocar a senha e ao conceder acesso pela relação.
  O login continua aceitando contas antigas.
- **Campos condicionais:** `visibleWhen` em `FieldDef` mostra um campo só quando a condição vale (ex.: o campo **Relação**
  de Usuários → Novo só aparece para o perfil MORADOR). Campo escondido não é validado nem enviado.
- **Conta ligada à relação:** a conta de um morador fica ligada a uma **relação**. Essa ligação só é feita na criação da
  conta (por "Conceder acesso" na relação ou pelo campo **Relação** em Usuários → Novo); o backend não religa depois.
- **Editar com campos vazios:** ao salvar uma edição com campos opcionais limpos (e-mail, telefone, datas, matrícula…), o
  front envia `null`, e o backend limpa o campo.

### Telas e experiência

- **Telas de carregamento e erro:** `src/app/loading.tsx` ("Carregando…", com `role="status"`), `error.tsx` (erro ao
  renderizar uma página, com botão "Tentar novamente") e `global-error.tsx` (erro no layout raiz). Erros de chamada à API
  continuam aparecendo no próprio formulário ou lista.
- **Acessibilidade das tabelas:** cada tabela tem `caption` (só para leitores de tela) e `th scope="col"`; a coluna
  ordenada informa `aria-sort`.
- **Consultas que chegam fora de ordem:** as listas e o detalhe descartam a resposta de uma consulta que já foi
  substituída por outra (por exemplo, ao digitar rápido na busca). A busca espera 300 ms antes de consultar a API.
- **Cache curto:** as consultas de moradores, relações e blocos ficam em memória por 15 s, para não repetir a mesma
  chamada a cada tela.
- **Datas:** o "hoje" usado nos formulários é o do fuso do navegador (e não o UTC), para não virar o dia depois das 21h no
  horário de Brasília.
- **Fonte:** a Inter vem do Google Fonts; sem internet o navegador usa a fonte do sistema.
- **Tema claro/escuro:** a escolha é guardada no `localStorage` (`proptech-tema`).
- **Idioma (PT/EN):** o botão **PT | EN** fica no topo (login, painel do síndico e portal). A escolha é guardada no
  `localStorage` (`proptech-idioma`) e o padrão é português. Sem biblioteca externa: o texto em português é a chave, e
  `src/i18n/en.ts` guarda a tradução. No código, use `t('Texto em português')` (ou `useT()` em componentes); variáveis
  entram como `t('{n} moradores', { n })`. Quando a mesma palavra tem sentidos diferentes, use um contexto após a barra
  (`t('Início|menu')`). Texto sem tradução aparece em português. Mensagens da API são traduzidas por `tApi` quando há
  correspondência; dados cadastrados (nomes, observações) não são traduzidos. Para um novo idioma, acrescente um dicionário
  e inclua-o em `src/i18n/index.ts`.

---

## 11. Problemas comuns

| Sintoma | Causa provável e o que fazer |
|---|---|
| Login falha com "erro de conexão" em `npm run dev` | O MS Moradores não está no ar na porta 7522. Suba o backend e confira `API_PROXY_TARGET` no `.env.local` |
| O Financeiro não carrega em `npm run dev` | O MS Financeiro não está no ar na porta 7523 (`FINANCEIRO_PROXY_TARGET`) |
| Login falha com erro de conexão no container Docker local | Esperado: a imagem não tem o proxy de desenvolvimento. Use `npm run dev` ou suba o gateway |
| Login falha com erro de conexão ou `404` no servidor | O problema costuma estar no gateway ou no backend. Confirme se o gateway aponta para a porta 7522 e repassa `Authorization`, `PATCH`/`DELETE` e os corpos de erro sem alterar |
| O site é desconectado e volta ao login a cada 15 minutos | O gateway não tem `POST /auth/refresh` e `POST /auth/logout` como rotas públicas do MS Moradores (veja o README do gateway) |
| A página dá `404` ou abre sem estilo | `NEXT_PUBLIC_BASE_PATH` está diferente do endereço aberto. Com `/condominio` no valor, o site responde em `/condominio/...` |
| Mudei uma `NEXT_PUBLIC_*` e nada mudou | Essas variáveis são lidas no build. Reinicie o `npm run dev` ou rode `docker compose up -d --build` |
| `Please either run infisical init to connect to a project…` | O frontend não usa o Infisical. Rode o comando sem `npx infisical run` |
| A página não carrega em `127.0.0.1:3000` | Em desenvolvimento use `localhost`; o Next.js pode bloquear o outro endereço |
| "CPF inválido" ao cadastrar um morador | O CPF precisa ter dígitos verificadores corretos. Para testar, use `529.982.247-25` |
| Erro de senha ao criar usuário ou conceder acesso | A senha precisa ter de 8 a 16 caracteres, com maiúscula, minúscula, número e caractere especial (ex.: `Senha@1234`) |
| `403` / "Acesso negado" ao abrir uma tela | O perfil da conta não tem permissão para aquela ação (por exemplo, morador tentando a área do síndico) |
| "A API demorou mais de 10 s para responder" | O backend ou o gateway está lento ou fora do ar. Tente de novo e confira os serviços |
| Serviços retorna erro de conexão ou 404 | Confira o health em `/condominio/servicos/health` na porta 7524. No desenvolvimento, confira `SERVICOS_PROXY_TARGET`. Em produção, cadastre `/servicos` no gateway com destino `http://HOST-INTERNO:7524/condominio/servicos`. |
| Job do Jenkins com a última etapa amarela | O container subiu, mas `/condominio` não respondeu a tempo. Veja o `docker logs` no fim do log do job |

## Histórico Git da integração

O ZIP também inclui `PropTech-integrado.bundle`, com a cópia inicial dos arquivos enviados e as alterações da integração. Para continuar o desenvolvimento com esse histórico, na pasta que contém o bundle execute `git clone -b main PropTech-integrado.bundle PropTech-com-historico`. Para rodar e apresentar o projeto, basta usar a pasta já extraída.
