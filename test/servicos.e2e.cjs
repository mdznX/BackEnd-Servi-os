const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { randomInt, randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module');
const { configurar } = require('../dist/configure');

let app;
let base;
let sindico;
let moradorA;
let moradorB;

const identificador = randomUUID().slice(0, 12);
const idA = randomInt(10000, 1000000000);
const idB = idA + 1;

function token(usuarioPerfil, usuarioId, moradorId) {
  return jwt.sign({ sub: usuarioId, usuarioId, moradorId, usuarioPerfil, imovelIds: [] },
    process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '10m' });
}

before(async () => {
  assert.ok(process.env.DATABASE_URL, 'Defina DATABASE_URL apontando para o banco de testes com as migrations aplicadas.');
  assert.ok(process.env.JWT_SECRET, 'Defina JWT_SECRET para assinar os tokens de teste.');
  sindico = token('SINDICO', idA + 2, null);
  moradorA = token('MORADOR', idA, idA);
  moradorB = token('MORADOR', idB, idB);

  const prefixo = process.env.API_PREFIX ?? '';
  app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  await configurar(app);
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + prefixo;
});

after(async () => {
  if (app) await app.close();
});

async function requisicao(metodo, rota, credencial, dados) {
  const headers = {};
  if (credencial) headers.authorization = 'Bearer ' + credencial;
  if (dados !== undefined) headers['content-type'] = 'application/json';
  const resposta = await fetch(base + rota, {
    method: metodo, headers, body: dados === undefined ? undefined : JSON.stringify(dados),
  });
  const texto = await resposta.text();
  return { status: resposta.status, dados: texto ? JSON.parse(texto) : null, rota, metodo };
}

function conferir(resposta, ...esperados) {
  assert.ok(esperados.includes(resposta.status),
    `${resposta.metodo} ${resposta.rota} deveria retornar ${esperados.join('/')}. Recebido ${resposta.status}: ${JSON.stringify(resposta.dados)}`);
  return resposta.dados;
}

async function criar(rota, credencial, dados) {
  const registro = conferir(await requisicao('POST', rota, credencial, dados), 201);
  assert.ok(Number.isInteger(registro.id) && registro.id > 0, `POST ${rota} deve devolver o id`);
  return registro;
}

async function obter(rota, credencial) {
  return conferir(await requisicao('GET', rota, credencial), 200);
}

async function listado(rota, credencial, id) {
  let pagina = 1;
  let resultado;
  do {
    resultado = await obter(`${rota}?page=${pagina}&pageSize=25`, credencial);
    assert.ok(Array.isArray(resultado.data));
    assert.equal(resultado.page, pagina);
    assert.equal(resultado.pageSize, 25);
    assert.ok(Number.isInteger(resultado.total) && resultado.total >= 0);
    assert.ok(Number.isInteger(resultado.totalPages) && resultado.totalPages >= 0);
    if (resultado.data.some((registro) => registro.id === id)) return true;
    pagina++;
  } while (pagina <= resultado.totalPages);
  return false;
}

function dia(deslocamento) {
  const data = new Date();
  data.setUTCDate(data.getUTCDate() + deslocamento);
  return data.toISOString().slice(0, 10);
}

function area(sufixo, status = 1) {
  return {
    area_comum_nome: 'Salão ' + identificador + ' ' + sufixo,
    area_comum_descricao: 'Área da suíte de aceitação', area_comum_capacidade: 10, area_comum_status: status,
  };
}

function reserva(areaId) {
  return { area_comum_id: areaId, reserva_data_reserva: dia(7), reserva_horario_inicio: '10:00', reserva_horario_fim: '11:00' };
}

function ocorrencia(sufixo) {
  return { ocorrencia_titulo: 'Reparo ' + identificador + ' ' + sufixo, ocorrencia_descricao: 'Iluminação da área comum com defeito.' };
}

function aviso(sufixo) {
  return { avisos_titulo: 'Aviso ' + identificador + ' ' + sufixo, avisos_mensagem: 'O salão passará por manutenção.' };
}

test('health é público e áreas exigem autenticação e perfil adequado', async () => {
  assert.equal((await obter('/health')).status, 'ok');
  conferir(await requisicao('GET', '/area_comum'), 401);
  conferir(await requisicao('POST', '/area_comum', moradorA, area('sem permissão')), 403);
  const criada = await criar('/area_comum', sindico, area('visível'));
  assert.equal((await obter('/area_comum/' + criada.id, moradorA)).area_comum_nome, criada.area_comum_nome);
  assert.equal(await listado('/area_comum', moradorA, criada.id), true);
  const alterada = conferir(await requisicao('PATCH', '/area_comum/' + criada.id, sindico, { area_comum_capacidade: 20 }), 200);
  assert.equal(alterada.area_comum_capacidade, 20);
});

test('reservas concorrentes bloqueiam o intervalo, preservam o dono e o cancelamento libera o horário', async () => {
  const local = await criar('/area_comum', sindico, area('concorrência'));
  const dados = reserva(local.id);
  conferir(await requisicao('POST', '/reserva', moradorA, { ...dados, reserva_morador_id: idB }), 403);
  const pessoas = [{ token: moradorA, id: idA }, { token: moradorB, id: idB }];
  const respostas = await Promise.all(pessoas.map(pessoa => requisicao('POST', '/reserva', pessoa.token, dados)));
  assert.deepEqual(respostas.map(r => r.status).sort(), [201, 409], JSON.stringify(respostas));
  const indice = respostas.findIndex(r => r.status === 201);
  const dono = pessoas[indice];
  const outro = pessoas[1 - indice];
  const criada = respostas[indice].dados;
  const rota = '/reserva/' + criada.id;
  assert.equal(criada.reserva_morador_id, dono.id);
  assert.equal(await listado('/reserva', dono.token, criada.id), true);
  assert.equal(await listado('/reserva', outro.token, criada.id), false);
  conferir(await requisicao('GET', rota, outro.token), 404);
  conferir(await requisicao('DELETE', rota, outro.token), 404);
  conferir(await requisicao('POST', '/reserva', outro.token, { ...dados, reserva_horario_inicio: '10:30', reserva_horario_fim: '11:30' }), 409);
  const cancelada = conferir(await requisicao('DELETE', rota, dono.token), 200);
  assert.equal(cancelada.reserva_tipo, 'CANCELADA');
  assert.equal(cancelada.reserva_status, 0);
  const nova = await criar('/reserva', outro.token, dados);
  assert.notEqual(nova.id, criada.id);
  assert.equal(nova.reserva_morador_id, outro.id);
});

test('áreas inativas e intervalos inválidos impedem criar reservas', async () => {
  const ativa = await criar('/area_comum', sindico, area('horários'));
  const inativa = await criar('/area_comum', sindico, area('inativa', 0));
  conferir(await requisicao('POST', '/reserva', moradorA, reserva(inativa.id)), 409);
  for (const [inicio, fim] of [['11:00', '10:00'], ['10:00', '10:00'], ['26:00', '27:00']]) {
    conferir(await requisicao('POST', '/reserva', moradorA, {
      ...reserva(ativa.id), reserva_horario_inicio: inicio, reserva_horario_fim: fim,
    }), 400);
  }
});

test('ocorrências são privadas e o síndico pode registrar a manutenção vinculada', async () => {
  conferir(await requisicao('POST', '/ocorrencia', moradorA, { ...ocorrencia('alheia'), ocorrencia_morador_id: idB }), 403);
  const criada = await criar('/ocorrencia', moradorA, ocorrencia('privada'));
  const rota = '/ocorrencia/' + criada.id;
  assert.equal(criada.ocorrencia_morador_id, idA);
  assert.equal((await obter(rota, moradorA)).id, criada.id);
  assert.equal((await obter(rota, sindico)).id, criada.id);
  assert.equal(await listado('/ocorrencia', moradorA, criada.id), true);
  assert.equal(await listado('/ocorrencia', moradorB, criada.id), false);
  conferir(await requisicao('GET', rota, moradorB), 404);

  const servico = {
    ocorrencia_id: criada.id, manutencao_descricao: 'Substituir lâmpada', manutencao_responsavel: 'Zeladoria',
    manutencao_data_solicitacao: dia(0), manutencao_tipo: 'PENDENTE',
  };
  conferir(await requisicao('POST', '/manutencao', moradorA, servico), 403);
  const ordem = await criar('/manutencao', sindico, servico);
  const lida = await obter('/manutencao/' + ordem.id, sindico);
  assert.equal(lida.ocorrencia_id, criada.id);
  assert.equal(lida.manutencao_descricao, servico.manutencao_descricao);
  assert.equal(await listado('/manutencao', sindico, ordem.id), true);
  const rotaManutencao = '/manutencao/' + ordem.id;
  conferir(await requisicao('GET', rotaManutencao, moradorB), 403);
  conferir(await requisicao('PATCH', rotaManutencao, sindico, { manutencao_data_conclusao: dia(-1) }), 400);
  const concluida = conferir(await requisicao('PATCH', rotaManutencao, sindico, {
    manutencao_tipo: 'CONCLUIDA', manutencao_data_conclusao: dia(0),
  }), 200);
  assert.equal(concluida.manutencao_tipo, 'CONCLUIDA');
  const encerrada = conferir(await requisicao('PATCH', rota, sindico, { ocorrencia_tipo: 'FINALIZADA' }), 200);
  assert.equal(encerrada.ocorrencia_tipo, 'FINALIZADA');
});

test('o mural do morador mostra avisos vigentes e oculta avisos expirados', async () => {
  conferir(await requisicao('POST', '/avisos', moradorA, aviso('sem permissão')), 403);
  const vigente = await criar('/avisos', sindico, { ...aviso('vigente'), avisos_data_expiracao: dia(7) });
  const expirado = await criar('/avisos', sindico, {
    ...aviso('expirado'), avisos_data_expiracao: dia(-2),
  });
  assert.equal(await listado('/avisos', moradorA, vigente.id), true);
  assert.equal(await listado('/avisos', moradorA, expirado.id), false);
  assert.equal((await obter('/avisos/' + vigente.id, moradorB)).avisos_titulo, vigente.avisos_titulo);
  conferir(await requisicao('GET', '/avisos/' + expirado.id, moradorB), 404);
  assert.equal((await obter('/avisos/' + expirado.id, sindico)).id, expirado.id);
});

test('resumo do síndico acompanha as quatro contagens do banco', async () => {
  conferir(await requisicao('GET', '/resumo', moradorA), 403);
  const antes = await obter('/resumo', sindico);
  const chaves = ['areasAtivas', 'reservasAtivas', 'ocorrenciasAbertas', 'avisosAtivos'];
  assert.deepEqual(Object.keys(antes).sort(), [...chaves].sort());
  for (const chave of chaves) assert.ok(Number.isInteger(antes[chave]) && antes[chave] >= 0);
  const local = await criar('/area_comum', sindico, area('resumo'));
  await criar('/reserva', moradorA, reserva(local.id));
  await criar('/ocorrencia', moradorA, ocorrencia('resumo'));
  await criar('/avisos', sindico, { ...aviso('resumo'), avisos_data_expiracao: dia(7) });
  await criar('/avisos', sindico, { ...aviso('resumo expirado'), avisos_data_expiracao: dia(-2) });
  await criar('/avisos', sindico, { ...aviso('resumo inativo'), avisos_status: 0 });
  const depois = await obter('/resumo', sindico);
  for (const chave of chaves) assert.equal(depois[chave], antes[chave] + 1, chave);
});
