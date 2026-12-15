// dashboard.controller.js — painel de controle (RF_29/UC14).
import * as service from './dashboard.service.js';

async function exibir(req, res) {
  const dados = await service.indicadores();
  // Só admin vê o indicador de cadastros pendentes
  const mostrarCadastrosPendentes =
    res.locals.currentUser && res.locals.currentUser.perfil === 'ADMINISTRADOR';
  res.render('dashboard/index', {
    title: 'Painel de controle',
    ...dados,
    mostrarCadastrosPendentes,
  });
}

export { exibir };
