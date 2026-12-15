// utils/erros.js — erros de negócio com status HTTP.
//
// Services lançam estes erros; controllers usam `err.status` para escolher
// entre re-renderizar o formulário (400), página 404 ou 403. Erros sem status
// são tratados como falha interna (500) pelo errorHandler.

class ErroValidacao extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ErroValidacao';
    this.status = 400;
  }
}

class NaoEncontrado extends Error {
  constructor(mensagem = 'Registro não encontrado.') {
    super(mensagem);
    this.name = 'NaoEncontrado';
    this.status = 404;
  }
}

/** Converte um parâmetro de rota em id inteiro positivo, ou null. */
function parseId(valor) {
  const texto = String(valor ?? '');
  if (!/^\d{1,10}$/.test(texto)) return null;
  const id = Number(texto);
  return id > 0 && id <= 4294967295 ? id : null;
}

export { ErroValidacao, NaoEncontrado, parseId };
