// utils/asyncHandler.js — encaminha erros de handlers assíncronos ao errorHandler.
//
// O Express 4 NÃO captura promessas rejeitadas: um `await` que falha dentro de
// um controller (ex.: banco fora do ar) deixava a requisição pendurada e, no
// Node 20+, podia derrubar o processo com "unhandledRejection". Este módulo
// resolve isso em um único ponto, sem precisar alterar cada controller.

/**
 * Envolve um handler (req, res, next) para que qualquer rejeição vá para `next(err)`.
 * Handlers de erro (4 argumentos) são preservados como estão.
 */
function asyncHandler(fn) {
  if (typeof fn !== 'function' || fn.length === 4 || fn.__asyncWrapped) return fn;
  const wrapped = function wrappedHandler(req, res, next) {
    try {
      const resultado = fn(req, res, next);
      if (resultado && typeof resultado.catch === 'function') {
        resultado.catch(next);
      }
      return resultado;
    } catch (err) {
      return next(err);
    }
  };
  wrapped.__asyncWrapped = true;
  return wrapped;
}

/**
 * Percorre um Router do Express e envolve todos os handlers de rota e
 * middlewares registrados nele (inclusive sub-routers).
 * @param {import('express').Router} router
 * @returns o próprio router (para encadear)
 */
function protegerRouter(router) {
  const stack = router?.stack || router?._router?.stack || [];
  for (const layer of stack) {
    if (layer.route) {
      for (const routeLayer of layer.route.stack) {
        routeLayer.handle = asyncHandler(routeLayer.handle);
      }
    } else if (layer.handle?.stack) {
      protegerRouter(layer.handle); // sub-router montado com router.use()
    } else {
      layer.handle = asyncHandler(layer.handle);
    }
  }
  return router;
}

export { asyncHandler, protegerRouter };
