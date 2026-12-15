// seed.js — dados iniciais (idempotente): admin + demo opcional.
// Exporta seedAdmin() e seedDemo() para uso em testes; run() só executa
// quando o arquivo é invocado diretamente (não importado).
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';
import { senhaForte } from '../src/utils/senha.js';

dotenv.config();

function getAdminEmail() {
  return process.env.ADMIN_EMAIL || 'admin@conectabem.net';
}

function getAdminName() {
  return process.env.ADMIN_NAME || 'Administrador';
}

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD;
}

function getDemoPassword() {
  return process.env.DEMO_PASSWORD || 'colab123';
}

function getAppEnv() {
  return process.env.APP_ENV || 'development';
}

function getSeedDemo() {
  return String(process.env.SEED_DEMO || 'false').toLowerCase() === 'true';
}

/** Verifica se a senha atende ao requisito; avisa se não. */
function validarOuAvisarSenha(senha, contexto) {
  if (!senhaForte(senha)) {
    const msg = `[seed] ${contexto}: senha não atende à política (mín. 8 chars, letra + número)`;
    if (getAppEnv() === 'production') {
      throw new Error(`${msg} — abortando em produção.`);
    }
    console.warn(`${msg} — prosseguindo em ${getAppEnv()}.`);
  }
}

/** Seed do administrador: sempre roda. */
export async function seedAdmin() {
  const adminPassword = getAdminPassword();
  if (!adminPassword) {
    console.warn('[seed] ADMIN_PASSWORD não definida; usuário admin NÃO será criado.');
    return;
  }

  validarOuAvisarSenha(adminPassword, 'ADMIN_PASSWORD');

  const adminEmail = getAdminEmail();
  const [rows] = await pool.query('SELECT `id` FROM `usuario` WHERE `email` = ?', [adminEmail]);

  if (rows.length > 0) {
    console.log(`[seed] usuário admin já existe (${adminEmail}); nada a fazer.`);
    return;
  }

  const hash = await bcrypt.hash(adminPassword, 12);
  await pool.query(
    'INSERT INTO `usuario` (`nome`, `email`, `senha_hash`, `perfil`, `status`, `ativo`) VALUES (?, ?, ?, ?, ?, 1)',
    [getAdminName(), adminEmail, hash, 'ADMINISTRADOR', 'ATIVO'],
  );

  console.log(`[seed] usuário administrador criado: ${adminEmail}`);
}

/** Seed de demonstração: só roda se SEED_DEMO=true e não produção. */
export async function seedDemo() {
  if (!getSeedDemo()) {
    console.log('[seed] SEED_DEMO=false; seed de demonstração pulado.');
    return;
  }
  if (getAppEnv() === 'production') {
    console.warn('[seed] APP_ENV=production; seed de demonstração ignorado (SEED_DEMO ignorado).');
    return;
  }

  console.log('[seed] Iniciando seed de demonstração...');

  // 1. Usuário colaborador de demonstração + voluntário ativo
  const colaboradorEmail = 'colaborador-demo@conectabem.net';
  let colaboradorId;
  const [colabRows] = await pool.query('SELECT `id` FROM `usuario` WHERE `email` = ?', [
    colaboradorEmail,
  ]);
  if (colabRows.length === 0) {
    const demoPassword = getDemoPassword();
    validarOuAvisarSenha(demoPassword, 'DEMO_PASSWORD (colaborador)');
    const hash = await bcrypt.hash(demoPassword, 12);
    const [result] = await pool.query(
      'INSERT INTO `usuario` (`nome`, `email`, `senha_hash`, `perfil`, `status`, `ativo`) VALUES (?, ?, ?, ?, ?, 1)',
      ['Ana Paula Ribeiro', colaboradorEmail, hash, 'COLABORADOR', 'ATIVO'],
    );
    colaboradorId = result.insertId;
    console.log(`[seed] usuário colaborador demo criado: ${colaboradorEmail}`);
  } else {
    colaboradorId = colabRows[0].id;
    console.log(`[seed] usuário colaborador demo já existe: ${colaboradorEmail}`);
  }

  const colaboradorCpf = '11144477735';
  const [volColabRows] = await pool.query('SELECT `id` FROM `voluntario` WHERE `usuario_id` = ?', [
    colaboradorId,
  ]);
  if (volColabRows.length === 0) {
    await pool.query(
      'INSERT INTO `voluntario` (`nome`, `cpf`, `telefone`, `especialidade`, `disponibilidade`, `usuario_id`, `ativo`) VALUES (?, ?, ?, ?, ?, ?, 1)',
      [
        'Ana Paula Ribeiro',
        colaboradorCpf,
        '(11) 99999-9999',
        'Administração',
        'Segunda a sexta',
        colaboradorId,
      ],
    );
    console.log(`[seed] voluntário do colaborador demo criado (CPF ${colaboradorCpf})`);
  } else {
    console.log(`[seed] voluntário do colaborador demo já existe`);
  }

  // 2. Cadastro pendente de demonstração (usuario PENDENTE/ativo=0 + voluntario ativo=0)
  const pendenteEmail = 'pendente@conectabem.net';
  let pendenteId;
  const [pendRows] = await pool.query('SELECT `id` FROM `usuario` WHERE `email` = ?', [
    pendenteEmail,
  ]);
  if (pendRows.length === 0) {
    const demoPassword = getDemoPassword();
    validarOuAvisarSenha(demoPassword, 'DEMO_PASSWORD (pendente)');
    const hash = await bcrypt.hash(demoPassword, 12);
    const [result] = await pool.query(
      'INSERT INTO `usuario` (`nome`, `email`, `senha_hash`, `perfil`, `status`, `ativo`) VALUES (?, ?, ?, ?, ?, 0)',
      ['Rafael Costa Lima', pendenteEmail, hash, 'COLABORADOR', 'PENDENTE'],
    );
    pendenteId = result.insertId;
    console.log(`[seed] usuário pendente demo criado: ${pendenteEmail}`);
  } else {
    pendenteId = pendRows[0].id;
    console.log(`[seed] usuário pendente demo já existe: ${pendenteEmail}`);
  }

  const pendenteCpf = '39053344705';
  const [volPendRows] = await pool.query('SELECT `id` FROM `voluntario` WHERE `usuario_id` = ?', [
    pendenteId,
  ]);
  if (volPendRows.length === 0) {
    await pool.query(
      'INSERT INTO `voluntario` (`nome`, `cpf`, `telefone`, `especialidade`, `disponibilidade`, `usuario_id`, `ativo`) VALUES (?, ?, ?, ?, ?, ?, 0)',
      ['Rafael Costa Lima', pendenteCpf, '(11) 88888-8888', 'Apoio', 'Fins de semana', pendenteId],
    );
    console.log(`[seed] voluntário pendente demo criado (CPF ${pendenteCpf})`);
  } else {
    console.log(`[seed] voluntário pendente demo já existe`);
  }

  // 3. Dois beneficiários com CPF válido
  const ben1Cpf = '52998224725';
  const [ben1Rows] = await pool.query('SELECT `id` FROM `beneficiario` WHERE `cpf` = ?', [ben1Cpf]);
  if (ben1Rows.length === 0) {
    await pool.query(
      'INSERT INTO `beneficiario` (`nome`, `cpf`, `data_nascimento`, `telefone`, `endereco`, `situacao_social`, `ativo`) VALUES (?, ?, ?, ?, ?, ?, 1)',
      [
        'Maria das Graças Silva',
        ben1Cpf,
        '1990-05-15',
        '(11) 97777-7777',
        'Rua das Flores, 100 — Jardim Esperança',
        'Vulnerável',
      ],
    );
    console.log(`[seed] beneficiário 1 criado (CPF ${ben1Cpf})`);
  }

  const ben2Cpf = '12345678909';
  const [ben2Rows] = await pool.query('SELECT `id` FROM `beneficiario` WHERE `cpf` = ?', [ben2Cpf]);
  if (ben2Rows.length === 0) {
    await pool.query(
      'INSERT INTO `beneficiario` (`nome`, `cpf`, `data_nascimento`, `telefone`, `endereco`, `situacao_social`, `ativo`) VALUES (?, ?, ?, ?, ?, ?, 1)',
      [
        'José Carlos Oliveira',
        ben2Cpf,
        '1985-10-20',
        '(11) 96666-6666',
        'Rua São Jorge, 200 — Vila Nova',
        'Idoso',
      ],
    );
    console.log(`[seed] beneficiário 2 criado (CPF ${ben2Cpf})`);
  }

  // 4. Um doador com CPF válido
  const doadorCpf = '98765432100';
  const [doadRows] = await pool.query('SELECT `id` FROM `doador` WHERE `documento` = ?', [
    doadorCpf,
  ]);
  if (doadRows.length === 0) {
    await pool.query(
      'INSERT INTO `doador` (`nome`, `documento`, `telefone`, `ativo`) VALUES (?, ?, ?, 1)',
      ['Marcos Antônio Pereira', doadorCpf, '(11) 95555-5555'],
    );
    console.log(`[seed] doador de exemplo criado (CPF ${doadorCpf})`);
  }

  // 5. Uma campanha ATIVA com descrição
  // Também procura o título antigo, para não duplicar em bancos já populados.
  const [campRows] = await pool.query('SELECT `id` FROM `campanha` WHERE `titulo` IN (?, ?)', [
    'Campanha do Agasalho 2026',
    'Campanha Demo Ativa',
  ]);
  if (campRows.length === 0) {
    await pool.query(
      'INSERT INTO `campanha` (`titulo`, `descricao`, `data_inicio`, `data_fim`, `status`) VALUES (?, ?, ?, ?, ?)',
      [
        'Campanha do Agasalho 2026',
        'Arrecadação de roupas e cobertores para as famílias atendidas durante o inverno.',
        '2026-01-01',
        '2026-12-31',
        'ATIVA',
      ],
    );
    console.log('[seed] campanha de exemplo criada');
  }

  console.log('[seed] Seed de demonstração concluído.');
}

/** Executa seeds apenas quando o arquivo é chamado diretamente. */
async function run() {
  try {
    await seedAdmin();
    await seedDemo();
  } catch (err) {
    console.error('[seed] erro:', err);
    process.exit(1);
  }
}

// pathToFileURL (mesmo padrão do migrate.js): `new URL(argv[1], 'file:')` não
// funciona com caminhos do Windows (C:\...) e o seed terminava sem fazer nada.
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  run().finally(() => {
    // Fecha o pool para permitir que o processo termine
    pool.end();
  });
}
