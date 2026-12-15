// Testes de ponta a ponta do módulo Beneficiários (UC03, RF_05–08, RN04),
// contra o MySQL de teste, com um ADMINISTRADOR e um COLABORADOR.
import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { resetDatabase, closeDatabase, pool } from '../helpers/db.js';
import { loginAgent } from '../helpers/auth.js';

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

const dadosBeneficiario = {
  nome: 'Maria da Silva',
  cpf: '529.982.247-25',
  telefone: '(18) 99999-0000',
  endereco: 'Rua A, 1',
  situacao_social: 'Vulnerabilidade social',
  pessoas_familia: '4',
  renda_familiar: '1.200,50',
};

let colab;
let admin;

async function idPorCpf(cpf) {
  const [[row]] = await pool.query('SELECT id FROM beneficiario WHERE cpf = ?', [cpf]);
  return row?.id;
}

async function cadastrar(agent = colab, dados = dadosBeneficiario) {
  const res = await agent.post('/beneficiarios').type('form').send(dados);
  return { res, id: await idPorCpf(dados.cpf.replace(/\D/g, '')) };
}

beforeEach(async () => {
  await resetDatabase();
  colab = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
  admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');
});

describe('Beneficiários — acesso', () => {
  it('exige login (RN05)', async () => {
    const res = await request(app).get('/beneficiarios/1');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login');
  });
});

describe('Beneficiários — cadastro, edição e busca (RF_05, RF_06, RF_08, RN04)', () => {
  it('COLABORADOR cadastra e é levado ao detalhe', async () => {
    const { res, id } = await cadastrar();
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`/beneficiarios/${id}`);

    const [[row]] = await pool.query(
      'SELECT cpf, telefone, pessoas_familia, renda_familiar FROM beneficiario WHERE id = ?',
      [id],
    );
    expect(row).toMatchObject({
      cpf: '52998224725',
      telefone: '18999990000',
      pessoas_familia: 4,
      renda_familiar: 1200.5,
    });

    const lista = await colab.get('/beneficiarios');
    expect(lista.status).toBe(200);
    expect(lista.text).toContain('Maria da Silva');
    expect(lista.text).toContain('529.982.247-25'); // CPF exibido com máscara
  });

  it('rejeita CPF duplicado com mensagem amigável', async () => {
    await cadastrar();
    const res = await colab
      .post('/beneficiarios')
      .type('form')
      .send({ ...dadosBeneficiario, nome: 'Outra Pessoa' });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Já existe um beneficiário com este CPF.');
  });

  it('CPF de beneficiário excluído: avisa e não dá erro 500', async () => {
    const { id } = await cadastrar();
    await admin.delete(`/beneficiarios/${id}`);
    const res = await colab.post('/beneficiarios').type('form').send(dadosBeneficiario);
    expect(res.status).toBe(400);
    expect(res.text).toContain('beneficiário excluído');
  });

  it('rejeita CPF inválido e mantém o que foi digitado', async () => {
    const res = await colab
      .post('/beneficiarios')
      .type('form')
      .send({ ...dadosBeneficiario, cpf: '111.111.111-11' });
    expect(res.status).toBe(400);
    expect(res.text).toContain('CPF inválido');
    expect(res.text).toContain('Maria da Silva');
  });

  it('edita os dados (RF_06)', async () => {
    const { id } = await cadastrar();
    const res = await colab
      .put(`/beneficiarios/${id}`)
      .type('form')
      .send({ ...dadosBeneficiario, nome: 'Maria da Silva Souza' });
    expect(res.status).toBe(302);
    const [[row]] = await pool.query('SELECT nome FROM beneficiario WHERE id = ?', [id]);
    expect(row.nome).toBe('Maria da Silva Souza');
  });

  it('busca por CPF com e sem pontuação e por parte do nome', async () => {
    await cadastrar();
    for (const q of ['529.982.247-25', '52998224725', 'silva']) {
      const res = await colab.get(`/beneficiarios?q=${encodeURIComponent(q)}`);
      expect(res.text).toContain('Maria da Silva');
    }
    const nada = await colab.get('/beneficiarios?q=Inexistente');
    expect(nada.text).toContain('Nenhum beneficiário encontrado');
  });

  it('filtra por status', async () => {
    const { id } = await cadastrar();
    await admin
      .post(`/beneficiarios/${id}/status`)
      .type('form')
      .send({ ativo: '0', motivo: 'Teste' });

    const ativos = await colab.get('/beneficiarios?status=ativo');
    expect(ativos.text).not.toContain('Maria da Silva');
    const inativos = await colab.get('/beneficiarios?status=inativo');
    expect(inativos.text).toContain('Maria da Silva');
  });
});

describe('Beneficiários — detalhe e atendimentos (RF_07)', () => {
  it('registra atendimento e mostra no histórico com autor', async () => {
    const { id } = await cadastrar();
    const res = await colab
      .post(`/beneficiarios/${id}/atendimentos`)
      .type('form')
      .send({ descricao: 'Entrega de cesta básica', data_atendimento: '2026-09-10T14:30' });
    expect(res.status).toBe(302);

    const detalhe = await colab.get(`/beneficiarios/${id}`);
    expect(detalhe.status).toBe(200);
    expect(detalhe.text).toContain('Entrega de cesta básica');
    expect(detalhe.text).toContain('10/09/2026 14:30');
    expect(detalhe.text).toContain('Colaborador Teste');
  });

  it('descrição vazia e data futura são rejeitadas', async () => {
    const { id } = await cadastrar();
    const vazio = await colab.post(`/beneficiarios/${id}/atendimentos`).type('form').send({});
    expect(vazio.status).toBe(400);
    expect(vazio.text).toContain('Descreva o atendimento realizado.');

    const futura = await colab
      .post(`/beneficiarios/${id}/atendimentos`)
      .type('form')
      .send({ descricao: 'X', data_atendimento: '2999-01-01T10:00' });
    expect(futura.status).toBe(400);
    expect(futura.text).toContain('não pode ser futura');

    const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM atendimento');
    expect(total).toBe(0);
  });

  it('beneficiário inativo não recebe atendimento', async () => {
    const { id } = await cadastrar();
    await admin
      .post(`/beneficiarios/${id}/status`)
      .type('form')
      .send({ ativo: '0', motivo: 'Mudou' });
    const res = await colab
      .post(`/beneficiarios/${id}/atendimentos`)
      .type('form')
      .send({ descricao: 'Tentativa' });
    expect(res.status).toBe(400);
    expect(res.text).toContain('inativo não recebe');
  });

  it('id inválido ou inexistente → 404', async () => {
    for (const url of [
      '/beneficiarios/abc',
      '/beneficiarios/999999',
      '/beneficiarios/1.5/editar',
    ]) {
      const res = await colab.get(url);
      expect(res.status).toBe(404);
    }
  });
});

describe('Beneficiários — permissões de status e exclusão (§12.2)', () => {
  it('COLABORADOR não vê botões de inativar/excluir e recebe 403 pela URL', async () => {
    const { id } = await cadastrar();
    const detalhe = await colab.get(`/beneficiarios/${id}`);
    expect(detalhe.text).not.toContain('modalInativar');
    expect(detalhe.text).not.toContain('_method=DELETE');

    const status = await colab
      .post(`/beneficiarios/${id}/status`)
      .type('form')
      .send({ ativo: '0', motivo: 'x' });
    expect(status.status).toBe(403);
    const excluir = await colab.delete(`/beneficiarios/${id}`);
    expect(excluir.status).toBe(403);
  });

  it('ADMINISTRADOR inativa (com motivo), reativa e exclui logicamente', async () => {
    const { id } = await cadastrar();

    const semMotivo = await admin
      .post(`/beneficiarios/${id}/status`)
      .type('form')
      .send({ ativo: '0' });
    expect(semMotivo.status).toBe(302);
    let [[row]] = await pool.query('SELECT ativo FROM beneficiario WHERE id = ?', [id]);
    expect(row.ativo).toBe(1);

    await admin
      .post(`/beneficiarios/${id}/status`)
      .type('form')
      .send({ ativo: '0', motivo: 'Mudou de cidade' });
    [[row]] = await pool.query('SELECT ativo, motivo_inativacao FROM beneficiario WHERE id = ?', [
      id,
    ]);
    expect(row).toMatchObject({ ativo: 0, motivo_inativacao: 'Mudou de cidade' });

    await admin.post(`/beneficiarios/${id}/status`).type('form').send({ ativo: '1' });
    [[row]] = await pool.query('SELECT ativo, motivo_inativacao FROM beneficiario WHERE id = ?', [
      id,
    ]);
    expect(row).toMatchObject({ ativo: 1, motivo_inativacao: null });

    const del = await admin.delete(`/beneficiarios/${id}`);
    expect(del.status).toBe(302);
    [[row]] = await pool.query('SELECT deleted_at FROM beneficiario WHERE id = ?', [id]);
    expect(row.deleted_at).not.toBeNull();
    const detalhe = await admin.get(`/beneficiarios/${id}`);
    expect(detalhe.status).toBe(404);
  });
});

describe('Beneficiários — integração com outros módulos', () => {
  it('inativo não aparece no select de distribuição e não recebe doação', async () => {
    const { id } = await cadastrar();
    await admin.post(`/beneficiarios/${id}/status`).type('form').send({ ativo: '0', motivo: 'x' });

    const form = await colab.get('/doacoes/distribuicoes/nova');
    expect(form.text).not.toContain('Maria da Silva');

    const res = await colab
      .post('/doacoes/distribuicoes')
      .type('form')
      .send({ beneficiario_id: String(id), item_id: '1', quantidade: '1' });
    expect(res.status).toBe(400);
  });
});

describe('Beneficiários — relatório (RF_S07)', () => {
  it('COLABORADOR vê o relatório com CPF mascarado e o acesso é auditado', async () => {
    await cadastrar();
    const res = await colab.get('/beneficiarios/relatorio');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Relatório de Beneficiários');
    expect(res.text).toContain('Maria da Silva');
    expect(res.text).toContain('***.982.247-**');
    expect(res.text).not.toContain('529.982.247-25');
    expect(res.text).not.toContain('52998224725');
    // Renda per capita: 1.200,50 ÷ 4 pessoas.
    expect(res.text).toMatch(/R\$\s300,13/);
    // Nunca atendido → aparece no alerta.
    expect(res.text).toContain('nunca atendido');
    // Colaborador não vê os botões de exportar.
    expect(res.text).not.toContain('formato=pdf');

    const [[log]] = await pool.query(
      "SELECT COUNT(*) AS c FROM audit_log WHERE entidade = 'beneficiario' AND detalhe LIKE 'GET /beneficiarios/relatorio%'",
    );
    expect(log.c).toBeGreaterThanOrEqual(1);
  });

  it('filtra por status e mostra o motivo de inativação', async () => {
    const { id } = await cadastrar();
    await cadastrar(colab, { ...dadosBeneficiario, nome: 'João Pereira', cpf: '123.456.789-09' });
    await admin
      .post(`/beneficiarios/${id}/status`)
      .type('form')
      .send({ ativo: '0', motivo: 'Mudou de cidade' });

    const inativos = await colab.get('/beneficiarios/relatorio?status=inativo');
    expect(inativos.text).toContain('Maria da Silva');
    expect(inativos.text).not.toContain('João Pereira');
    expect(inativos.text).toContain('Mudou de cidade');

    const ativos = await colab.get('/beneficiarios/relatorio?status=ativo');
    expect(ativos.text).toContain('João Pereira');
    expect(ativos.text).not.toContain('Maria da Silva');
  });

  it('filtro inválido volta com mensagem', async () => {
    const res = await colab.get('/beneficiarios/relatorio?cadastro_inicio=2026-02-31');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/beneficiarios/relatorio');
    const tela = await colab.get('/beneficiarios/relatorio');
    expect(tela.text).toContain('Data inicial de cadastro inválida');
  });

  it('exportação: ADMINISTRADOR baixa PDF e planilha; COLABORADOR recebe 403', async () => {
    await cadastrar();
    const pdf = await admin.get('/beneficiarios/relatorio?formato=pdf').buffer(true);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.headers['content-disposition']).toMatch(/relatorio-beneficiarios-.*\.pdf/);

    const xlsx = await admin.get('/beneficiarios/relatorio?formato=xlsx&status=ativo').buffer(true);
    expect(xlsx.status).toBe(200);
    expect(xlsx.headers['content-type']).toContain('spreadsheetml');

    const negado = await colab.get('/beneficiarios/relatorio?formato=pdf');
    expect(negado.status).toBe(403);

    const invalido = await admin.get('/beneficiarios/relatorio?formato=doc');
    expect(invalido.status).toBe(400);
  });

  it('aparece na lista de relatórios e na tela de beneficiários', async () => {
    const rel = await colab.get('/relatorios');
    expect(rel.text).toContain('/beneficiarios/relatorio');
    const lista = await colab.get('/beneficiarios');
    expect(lista.text).toContain('/beneficiarios/relatorio');
  });
});
