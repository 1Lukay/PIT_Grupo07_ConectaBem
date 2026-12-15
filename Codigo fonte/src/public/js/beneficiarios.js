/* global document, window */
// beneficiarios.js — melhorias de usabilidade do módulo Beneficiários.
// Tudo aqui é progressivo: sem JavaScript as telas continuam funcionando e a
// validação definitiva é sempre a do servidor.
(function () {
  'use strict';

  function soDigitos(v) {
    return String(v || '').replace(/\D/g, '');
  }

  function mascaraCpf(v) {
    var d = soDigitos(v).slice(0, 11);
    if (d.length > 9) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
    if (d.length > 6) return d.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
    if (d.length > 3) return d.replace(/(\d{3})(\d{1,3})/, '$1.$2');
    return d;
  }

  function mascaraTelefone(v) {
    var d = soDigitos(v).slice(0, 11);
    if (d.length > 10) return d.replace(/(\d{2})(\d{5})(\d{1,4})/, '($1) $2-$3');
    if (d.length > 6) return d.replace(/(\d{2})(\d{4})(\d{1,4})/, '($1) $2-$3');
    if (d.length > 2) return d.replace(/(\d{2})(\d{1,5})/, '($1) $2');
    return d;
  }

  // Mesmo algoritmo do servidor (utils/documento.js), só para feedback imediato.
  function cpfValido(v) {
    var d = soDigitos(v);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    function dv(base, peso) {
      var soma = 0;
      for (var i = 0; i < base.length; i++) soma += Number(base[i]) * (peso - i);
      var r = soma % 11;
      return r < 2 ? 0 : 11 - r;
    }
    var d1 = dv(d.slice(0, 9), 10);
    var d2 = dv(d.slice(0, 9) + d1, 11);
    return d1 === Number(d[9]) && d2 === Number(d[10]);
  }

  function aplicarMascara(input, fn) {
    input.value = fn(input.value);
    input.addEventListener('input', function () {
      input.value = fn(input.value);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var cpf = document.querySelector('[data-mascara="cpf"]');
    if (cpf) {
      aplicarMascara(cpf, mascaraCpf);
      var aviso = document.getElementById('cpf-feedback');
      cpf.addEventListener('blur', function () {
        if (!cpf.value) return cpf.classList.remove('is-invalid', 'is-valid');
        var ok = cpfValido(cpf.value);
        cpf.classList.toggle('is-invalid', !ok);
        cpf.classList.toggle('is-valid', ok);
        if (aviso) aviso.textContent = ok ? '' : 'CPF inválido — confira os dígitos.';
      });
    }

    document.querySelectorAll('[data-mascara="telefone"]').forEach(function (el) {
      aplicarMascara(el, mascaraTelefone);
    });

    // Contador de caracteres para campos com limite.
    document.querySelectorAll('[data-contador]').forEach(function (el) {
      var alvo = document.getElementById(el.getAttribute('data-contador'));
      var max = Number(el.getAttribute('maxlength')) || 0;
      if (!alvo || !max) return;
      function atualizar() {
        alvo.textContent = el.value.length + '/' + max;
      }
      atualizar();
      el.addEventListener('input', atualizar);
    });

    // Linhas da tabela clicáveis (o link do nome continua acessível por teclado).
    document.querySelectorAll('tr[data-href]').forEach(function (tr) {
      tr.addEventListener('click', function (e) {
        if (e.target.closest('a, button, form, input')) return;
        window.location.href = tr.getAttribute('data-href');
      });
    });

    // Confirmações de ações destrutivas.
    // Relatório: botão Imprimir (gera também o PDF pelo "Salvar como PDF").
    document.querySelectorAll('[data-imprimir]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.print();
      });
    });

    document.querySelectorAll('form[data-confirmar]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        if (!window.confirm(form.getAttribute('data-confirmar'))) e.preventDefault();
      });
    });
  });
})();
