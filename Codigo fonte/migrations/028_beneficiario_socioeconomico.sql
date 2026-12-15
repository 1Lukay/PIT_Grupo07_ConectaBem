-- 028_beneficiario_socioeconomico.sql — Complemento do cadastro de
-- beneficiários (RF_05: "dados pessoais e socioeconômicos"; §11.3 cita a
-- composição familiar como dado sensível).
--
-- - email: contato opcional;
-- - pessoas_familia: composição familiar (nº de pessoas na residência);
-- - renda_familiar: renda mensal total da família (R$), opcional;
-- - situacao_social: passa a TEXT (o relato social costuma passar de 255);
-- - observacoes: anotações internas da equipe;
-- - motivo_inativacao / inativado_em: rastreabilidade de quem saiu do
--   atendimento e por quê (exibido no detalhe).
ALTER TABLE `beneficiario`
  ADD COLUMN `email` VARCHAR(255) NULL DEFAULT NULL AFTER `telefone`,
  ADD COLUMN `pessoas_familia` TINYINT UNSIGNED NULL DEFAULT NULL AFTER `endereco`,
  ADD COLUMN `renda_familiar` DECIMAL(10,2) NULL DEFAULT NULL AFTER `pessoas_familia`,
  MODIFY COLUMN `situacao_social` TEXT NULL,
  ADD COLUMN `observacoes` TEXT NULL DEFAULT NULL AFTER `situacao_social`,
  ADD COLUMN `motivo_inativacao` VARCHAR(255) NULL DEFAULT NULL AFTER `ativo`,
  ADD COLUMN `inativado_em` TIMESTAMP NULL DEFAULT NULL AFTER `motivo_inativacao`,
  ADD CONSTRAINT `chk_beneficiario_renda` CHECK (`renda_familiar` IS NULL OR `renda_familiar` >= 0);
