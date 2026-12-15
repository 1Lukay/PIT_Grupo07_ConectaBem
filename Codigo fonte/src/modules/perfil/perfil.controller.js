// perfil.controller.js — handlers de perfil do usuário logado.
import * as service from './perfil.service.js';

function notFound(res, message) {
  res.status(404).render('pages/error', { title: 'Erro 404', status: 404, message });
}

async function mostrar(req, res) {
  const perfil = await service.obterPerfil(req.session.user.id);
  if (!perfil) return notFound(res, 'Perfil não encontrado.');

  // Converter data_nascimento para YYYY-MM-DD para o input type="date"
  let dataNascimentoFormatada = '';
  if (perfil.data_nascimento) {
    const dt = new Date(perfil.data_nascimento + 'T00:00:00');
    if (!isNaN(dt.getTime())) {
      dataNascimentoFormatada = dt.toISOString().split('T')[0];
    }
  }

  res.render('perfil/index', { title: 'Meu perfil', perfil, dataNascimentoFormatada });
}

async function atualizar(req, res) {
  try {
    await service.atualizarPerfil(req.session.user.id, req.body);
    // Atualiza nome na sessão
    req.session.user = { ...req.session.user, nome: req.body.nome };
    req.session.flash = { type: 'success', message: 'Perfil atualizado com sucesso.' };
    return res.redirect('/meu-perfil');
  } catch (err) {
    const perfil = await service.obterPerfil(req.session.user.id);
    let dataNascimentoFormatada = '';
    if (perfil?.data_nascimento) {
      const dt = new Date(perfil.data_nascimento + 'T00:00:00');
      if (!isNaN(dt.getTime())) {
        dataNascimentoFormatada = dt.toISOString().split('T')[0];
      }
    }
    return res.status(400).render('perfil/index', {
      title: 'Meu perfil',
      perfil: { ...perfil, ...req.body, data_nascimento: req.body.data_nascimento },
      dataNascimentoFormatada,
      erro: err.message,
    });
  }
}

export { mostrar, atualizar };
