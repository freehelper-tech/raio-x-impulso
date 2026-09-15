/* =========================================================================
   Raio-X do Negócio — Impulso Stone
   Provisionamento da BASE DEDICADA (Azure SQL).

   Esta base é EXCLUSIVA deste projeto. Não tem vínculo com mestres-leads
   nem com nenhuma outra base. Rode os passos abaixo uma única vez.
========================================================================= */

/* -------------------------------------------------------------------------
   PASSO 1 — Criar o banco novo (rode conectado ao banco "master").
   No Azure SQL, CREATE DATABASE precisa estar sozinho no batch.
------------------------------------------------------------------------- */
-- CREATE DATABASE [impulso-raiox];
-- GO


/* -------------------------------------------------------------------------
   PASSO 2 — Criar o LOGIN no servidor (rode conectado ao "master").
   Troque 'SENHA_FORTE_AQUI' por uma senha forte e guarde-a em
   RAIOX_DB_PASSWORD (variável de ambiente na Vercel).
------------------------------------------------------------------------- */
-- CREATE LOGIN raiox_api WITH PASSWORD = 'SENHA_FORTE_AQUI';
-- GO


/* -------------------------------------------------------------------------
   PASSO 3 — Dentro do banco [impulso-raiox], criar a tabela, o usuário
   e conceder SOMENTE INSERT. (Conecte-se ao banco impulso-raiox e rode.)
------------------------------------------------------------------------- */

CREATE TABLE dbo.diagnosticos (
    id                UNIQUEIDENTIFIER  NOT NULL DEFAULT NEWID(),
    criado_em         DATETIME2         NOT NULL DEFAULT SYSUTCDATETIME(),

    nome              NVARCHAR(120)     NOT NULL,
    email             NVARCHAR(180)     NOT NULL,
    whatsapp          NVARCHAR(20)      NULL,

    -- Resultado
    tema_principal    NVARCHAR(20)      NOT NULL,   -- caixa | preco | vendas | digital | credito
    top3              NVARCHAR(200)     NULL,        -- ex.: "caixa,preco,vendas"

    -- Respostas cruas (para análise)
    q1_dificuldade    NVARCHAR(30)      NULL,
    q2_tempo          NVARCHAR(30)      NULL,
    q3_faturamento    NVARCHAR(30)      NULL,
    q4_canal          NVARCHAR(30)      NULL,
    q5_lucro          NVARCHAR(30)      NULL,
    q6_dinheiro       NVARCHAR(30)      NULL,
    q7_produto        NVARCHAR(30)      NULL,
    q8_controle       NVARCHAR(30)      NULL,

    score_caixa       INT               NULL,
    score_preco       INT               NULL,
    score_vendas      INT               NULL,
    score_digital     INT               NULL,
    score_credito     INT               NULL,

    -- LGPD
    lgpd_consentimento BIT              NOT NULL DEFAULT 0,

    -- Integração com a comunidade (Klubs)
    virou_membro      BIT               NOT NULL DEFAULT 0,
    virou_membro_em   DATETIME2         NULL,

    origem            NVARCHAR(60)      NOT NULL DEFAULT 'raio-x-impulso',

    CONSTRAINT PK_diagnosticos PRIMARY KEY (id)
);
GO

CREATE INDEX IX_diagnosticos_email    ON dbo.diagnosticos (email);
CREATE INDEX IX_diagnosticos_criado   ON dbo.diagnosticos (criado_em);
GO

-- Usuário do banco ligado ao login, com o MÍNIMO de permissão possível.
CREATE USER raiox_api FOR LOGIN raiox_api;
GO

-- A API só insere. Nada de SELECT/UPDATE/DELETE para este usuário.
GRANT INSERT ON dbo.diagnosticos TO raiox_api;
GO

/* -------------------------------------------------------------------------
   OBS: a marcação de "virou_membro" (webhook da Klubs) precisará de UPDATE.
   Quando isso for ligado, crie um SEGUNDO usuário só para o webhook, com
   GRANT UPDATE (tema_principal? não — apenas as colunas virou_membro), para
   manter o princípio de menor privilégio. Ex.:

   -- CREATE LOGIN raiox_webhook WITH PASSWORD = '...';
   -- CREATE USER  raiox_webhook FOR LOGIN raiox_webhook;
   -- GRANT UPDATE, SELECT ON dbo.diagnosticos TO raiox_webhook;
------------------------------------------------------------------------- */
