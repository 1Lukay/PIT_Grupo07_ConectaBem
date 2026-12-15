-- 027_usuario_voluntario_status.sql — Vínculo usuário↔voluntário, status de
-- usuário e campos extras do voluntário (unificação com Luiz/Flask).
--
-- - voluntario.usuario_id: liga o cadastro público (usuario) ao voluntário.
--   NULL para voluntários antigos (não há CPF em usuario para JOIN); UNIQUE
--   garante 1 usuário por voluntário e ON DELETE SET NULL preserva o histórico.
-- - voluntario.data_nascimento / observacoes: campos do formulário Flask.
-- - usuario.status: controla cadastro pendente de aprovação (PENDENTE não loga).
--   `ativo` é mantido por compatibilidade; o status é a fonte de verdade do
--   fluxo de aprovação.

ALTER TABLE `voluntario`
  ADD COLUMN `usuario_id` INT UNSIGNED NULL DEFAULT NULL AFTER `id`,
  ADD UNIQUE KEY `uq_voluntario_usuario` (`usuario_id`),
  ADD CONSTRAINT `fk_voluntario_usuario` FOREIGN KEY (`usuario_id`)
    REFERENCES `usuario` (`id`) ON DELETE SET NULL,
  ADD COLUMN `data_nascimento` DATE NULL DEFAULT NULL AFTER `disponibilidade`,
  ADD COLUMN `observacoes` TEXT NULL DEFAULT NULL AFTER `data_nascimento`;

ALTER TABLE `usuario`
  ADD COLUMN `status` ENUM('PENDENTE', 'ATIVO', 'INATIVO') NOT NULL DEFAULT 'ATIVO' AFTER `perfil`,
  ADD KEY `idx_usuario_status` (`status`);

-- Backfill: reflete o estado atual de `ativo` no novo `status`.
UPDATE `usuario` SET `status` = CASE WHEN `ativo` = 1 THEN 'ATIVO' ELSE 'INATIVO' END;
