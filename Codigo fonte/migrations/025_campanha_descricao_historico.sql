UPDATE `campanha`
SET `descricao` = 'Descrição não informada antes da validação obrigatória.'
WHERE `descricao` IS NULL OR TRIM(`descricao`) = '';
