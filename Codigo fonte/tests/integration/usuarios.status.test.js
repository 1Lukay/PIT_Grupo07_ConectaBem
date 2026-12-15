import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { resetDatabase, closeDatabase, pool } from '../helpers/db.js';
import * as repository from '../../src/modules/usuarios/usuarios.repository.js';

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

async function estadoDe(id) {
  const [rows] = await pool.query('SELECT `ativo`, `status` FROM `usuario` WHERE `id` = ?', [id]);
  return rows[0];
}

async function criarUsuario(email, status) {
  return repository.create({
    nome: `Usuario ${email}`,
    email,
    senhaHash: 'hash-de-teste',
    perfil: 'COLABORADOR',
    status,
  });
}

describe('usuarios.repository — sincronização ativo/status', () => {
  it('criar sem status grava ativo=1 e status=ATIVO', async () => {
    const id = await criarUsuario('sync1@conectabem.net', undefined);
    expect(await estadoDe(id)).toEqual({ ativo: 1, status: 'ATIVO' });
  });

  it('criar com status PENDENTE grava ativo=0', async () => {
    const id = await criarUsuario('sync2@conectabem.net', 'PENDENTE');
    expect(await estadoDe(id)).toEqual({ ativo: 0, status: 'PENDENTE' });
  });

  it('criar com status INATIVO grava ativo=0', async () => {
    const id = await criarUsuario('sync3@conectabem.net', 'INATIVO');
    expect(await estadoDe(id)).toEqual({ ativo: 0, status: 'INATIVO' });
  });

  it('ativar um PENDENTE muda ativo=1 e status=ATIVO', async () => {
    const id = await criarUsuario('sync4@conectabem.net', 'PENDENTE');
    await repository.setAtivo(id, true);
    expect(await estadoDe(id)).toEqual({ ativo: 1, status: 'ATIVO' });
  });

  it('desativar muda ativo=0 e status=INATIVO', async () => {
    const id = await criarUsuario('sync5@conectabem.net', 'ATIVO');
    await repository.setAtivo(id, false);
    expect(await estadoDe(id)).toEqual({ ativo: 0, status: 'INATIVO' });
  });
});
