# PropTech · Microsserviço de Serviços

Backend do painel do síndico e do Portal do Morador. Uma API NestJS reúne cinco recursos do mesmo domínio. O Prisma grava em um banco MySQL exclusivo de Serviços. As relações internas ligam cada reserva à sua área comum e cada manutenção à sua ocorrência. O identificador do morador é uma referência externa.

## Rodar localmente com Docker

1. Extraia o ZIP e abra um terminal na pasta que contém este README.
2. Copie `.env.example` para `.env`. No PowerShell, use `Copy-Item .env.example .env`. No Linux ou macOS, use `cp .env.example .env`.
3. Para usar as contas do projeto, configure `JWT_SECRET` com o mesmo valor usado pelo MS Moradores. As credenciais de exemplo servem ao ambiente local.
4. Rode o comando abaixo. O Compose inicia o MySQL, aguarda o banco responder, aplica as migrações pendentes e inicia a API.

```sh
docker compose up -d --build --wait
```

| Recurso local | Endereço |
|---|---|
| Verificar API e banco | http://localhost:7524/condominio/servicos/health |
| Explorar as rotas e os campos no Swagger | http://localhost:7524/condominio/servicos/docs |
| Baixar a especificação OpenAPI | http://localhost:7524/condominio/servicos/docs-json |

O banco começa vazio. O Swagger abre sem login. Para usar as rotas de negócio, faça login no MS Moradores e cole o **token de acesso** no botão **Authorize**. O teste automatizado usa identidades de demonstração e funciona sem os outros microsserviços.

Para ver a saída da API, use `docker compose logs api`. Para encerrar, use `docker compose down`. O volume nomeado mantém os dados entre execuções. O MySQL local escuta em `127.0.0.1:3307`. Para alterar essa porta use `MYSQL_HOST_PORT` e ajuste a URL local. Para alterar a porta pública da API use `API_HOST_PORT`. Senhas com caracteres reservados em URLs exigem codificação na `DATABASE_URL`. O Compose também aceita uma URL completa em `DATABASE_URL_DOCKER`.

## Rotas e perfis

A base da API é `/condominio/servicos`. As cinco coleções aceitam `GET` e `POST`. As rotas `/<coleção>/{id}` aceitam `GET`, `PATCH` e `DELETE`, respeitando as permissões abaixo. `DELETE` inativa o registro. Para reservas, também o marca como cancelado e libera o horário.

| Coleção | Síndico | Morador |
|---|---|---|
| `/area_comum` | Cadastra nome, descrição e capacidade. Pode editar e inativar. | Consulta áreas ativas. |
| `/reserva` | Consulta e administra reservas, confirma, remarca ou cancela. Na criação informa `reserva_morador_id`. | Solicita uma reserva pendente em seu nome, consulta e cancela as próprias. |
| `/ocorrencia` | Abre em nome de um morador, acompanha, altera o andamento e inativa. | Abre com título e descrição e acompanha as próprias. |
| `/manutencao` | Registra manutenção vinculada a uma ocorrência ativa, informa responsável, datas e andamento. | Acesso reservado ao síndico. |
| `/avisos` | Publica, edita, inativa e consulta o histórico. | Lê os avisos ativos e vigentes. A expiração inclui o dia informado, no fuso de São Paulo. |

`GET /resumo` fornece ao síndico os totais `areasAtivas`, `reservasAtivas`, `ocorrenciasAbertas` e `avisosAtivos`. As listagens aceitam `page`, `pageSize` (até 500), `busca` e os filtros específicos documentados no Swagger. A resposta usa `{ data, total, page, pageSize, totalPages }`.

## Uma demonstração em cinco passos

Use o Swagger com contas de demonstração do condomínio. Ao trocar de conta, substitua o token em **Authorize**.

1. Como síndico, use `POST /area_comum` com `{"area_comum_nome":"Salão","area_comum_capacidade":30}`. Copie o `id` retornado.
2. Como morador, use `POST /reserva` com o corpo abaixo. Troque `area_comum_id` pelo ID copiado e escolha a data da demonstração. A API obtém a identidade do morador pelo JWT e devolve a reserva pendente.

   ```json
   {
     "area_comum_id": 1,
     "reserva_data_reserva": "2027-04-10",
     "reserva_horario_inicio": "18:00",
     "reserva_horario_fim": "20:00"
   }
   ```

3. Como outro morador, solicite a mesma área para 19h–20h desse dia. O resultado esperado é HTTP `409`. Duas solicitações simultâneas também passam pelo bloqueio transacional no registro da área. Intervalos consecutivos, por exemplo 18h–20h e 20h–21h, podem coexistir.
4. Como síndico, use `PATCH /reserva/{id}` com `{"reserva_tipo":"CONFIRMADA"}`. Volte à conta do primeiro morador e consulte `GET /reserva`.
5. Como morador, abra uma ocorrência com `{"ocorrencia_titulo":"Luz do salão","ocorrencia_descricao":"Lâmpada queimada"}`. Como síndico, use o ID recebido em `POST /manutencao` e publique um comunicado em `POST /avisos`. O morador acompanha a ocorrência e lê o aviso no mural da API.

## Conectar ao projeto da faculdade

- **Banco.** Aponte `DATABASE_URL` para o banco de **Serviços** autorizado pela faculdade, com um usuário restrito a esse banco. Use o nome exato atribuído ao grupo. A API pode rodar como container independente com `DATABASE_URL` e `JWT_SECRET` fornecidos pelo ambiente. A imagem roda `prisma migrate deploy` ao iniciar, então o usuário de migração precisa poder criar as tabelas e índices. Se o ambiente separa permissões, aplique as migrações no pipeline e inicie o processo da API com `node dist/main.js`.
- **Identidade.** O MS Moradores emite os tokens e cuida da renovação. Serviços valida a assinatura HS256, a expiração, `usuarioId`, `usuarioPerfil` e `moradorId`. A restrição de autoria vale tanto na listagem quanto na consulta individual. Para ações administrativas que exigem um morador, a interface pode usar o cadastro que já carrega do MS Moradores. Serviços não consulta as tabelas de outros bancos.
- **Gateway.** Cadastre o prefixo `/servicos` com destino `http://HOST-INTERNO:7524/condominio/servicos`. Em uma instalação nova, `SERVICOS_API_URL` também pode inicializar esse cadastro. Configure `GET /health` como público. O frontend chamará `/condominio/gateway/servicos` no mesmo domínio e enviará `Authorization: Bearer <accessToken>`.
- **Frontend.** O projeto da raiz já integra os cinco recursos, o portal e a visão geral. Os adaptadores estão em `src/services/servicosService.ts` e `src/resources/servicos/` no frontend. [Instruções para rodar o conjunto](../../README.md).
- **Corpos de requisição.** Envie os campos de entrada do Swagger. Remova valores derivados como `id`, `area_comum_label`, `ocorrencia_label` e campos terminados em `__label`. Datas de publicação e de abertura são preenchidas pelo servidor. Para datas opcionais vazias envie `null` ou omita o campo. Para cadastro pelo morador basta enviar os dados do pedido. As respostas oferecem um rótulo com o ID quando o nome do morador não está disponível.

## Rodar com Node e executar os testes

Para executar a aplicação fora do Docker, use Node.js 22.12 ou superior, crie um banco MySQL e ajuste `.env`. Rode, na ordem, `npm ci`, `npm run db:migrate`, `npm run build` e `npm start`.

A suíte de aceitação abre uma API em porta temporária e usa MySQL real. Para reproduzir os testes sem usar os dados da demonstração:

1. Copie `.env.example` para `.env.teste`. Defina `MYSQL_DATABASE=servicos_teste`, `MYSQL_HOST_PORT=3308` e `DATABASE_URL=mysql://servicos:servicos_dev_local@127.0.0.1:3308/servicos_teste`. Mantenha a chave JWT de teste separada das credenciais de produção.
2. Na pasta do projeto, execute:

   ```sh
   docker compose -p proptech-servicos-teste --env-file .env.teste up -d --wait mysql
   npm ci
   node --env-file=.env.teste node_modules/prisma/build/index.js migrate deploy
   npm test
   docker compose -p proptech-servicos-teste --env-file .env.teste down
   ```

Os testes criam seus próprios registros, usam IDs distintos a cada execução e cobrem as cinco entidades, a separação entre dois moradores, a concorrência na agenda, o cancelamento, as regras do mural e os totais do painel.

## Arquivos principais

- `prisma/schema.prisma` e `prisma/migrations/` descrevem as tabelas, índices e vínculos.
- `src/agenda/` implementa áreas comuns e reservas.
- `src/atendimento/` implementa ocorrências, manutenções e avisos.
- `src/common/auth.ts` aplica autenticação e autorização. `src/app.module.ts` reúne os módulos, a visão geral e a saúde da API.
- `test/servicos.e2e.cjs` verifica as rotas HTTP em um banco de teste.
