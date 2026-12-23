/* Campanha Domingão (27/12/2026) — base EXCLUSIVA: impulso-domingao.
   O CPF nunca é gravado em texto: cpf_cifrado só abre com a chave privada,
   que não fica no site nem no banco. */
CREATE TABLE dbo.cadastros (
  seq            BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY CLUSTERED,
  id             UNIQUEIDENTIFIER NOT NULL,           -- gerado no navegador: reenvio não duplica
  criado_em      DATETIME2(3)  NOT NULL DEFAULT SYSUTCDATETIME(),
  nome           NVARCHAR(120) NOT NULL,
  email          NVARCHAR(180) NOT NULL,
  whatsapp       VARCHAR(11)   NOT NULL,
  cpf_cifrado    VARCHAR(400)  NULL,                  -- RSA-OAEP; NULL depois da limpeza
  cpf_hash       CHAR(64)      NOT NULL,              -- HMAC, só para achar repetidos
  faixa_etaria   NVARCHAR(60)  NOT NULL,
  renda          NVARCHAR(60)  NOT NULL,
  segmento       NVARCHAR(60)  NOT NULL,
  origem         NVARCHAR(80)  NOT NULL,
  q1 VARCHAR(20) NULL, q2 VARCHAR(20) NULL, q3 VARCHAR(20) NULL, q4 VARCHAR(20) NULL,
  q5 VARCHAR(20) NULL, q6 VARCHAR(20) NULL, q7 VARCHAR(20) NULL, q8 VARCHAR(20) NULL,
  tema_principal VARCHAR(20)   NOT NULL,
  top3           VARCHAR(100)  NULL,
  utm_source     NVARCHAR(80)  NULL,
  utm_medium     NVARCHAR(80)  NULL,
  utm_campaign   NVARCHAR(80)  NULL,
  lgpd_versao    VARCHAR(20)   NOT NULL,
  klubs_status   VARCHAR(20)   NOT NULL DEFAULT 'pendente', -- pendente|enviando|criado|ja_existe|repetido|erro
  klubs_id       BIGINT        NULL,
  klubs_detalhe  NVARCHAR(300) NULL,
  klubs_em       DATETIME2(3)  NULL
);
GO
CREATE UNIQUE INDEX UX_cadastros_id ON dbo.cadastros(id);
CREATE INDEX IX_cadastros_status ON dbo.cadastros(klubs_status, seq);
GO
CREATE TABLE dbo.eventos (
  seq BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY CLUSTERED,
  criado_em DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  tipo VARCHAR(12) NOT NULL                            -- visita | inicio
);
GO
/* O painel lê só esta visão: sem CPF nenhum. */
CREATE VIEW dbo.vw_painel AS
  SELECT seq, criado_em, nome, email, whatsapp, faixa_etaria, renda, segmento, q2, tema_principal, utm_source, klubs_status
  FROM dbo.cadastros;
GO
GRANT INSERT ON dbo.cadastros TO domingao_api;
GRANT INSERT ON dbo.eventos   TO domingao_api;
GRANT SELECT ON dbo.vw_painel TO domingao_dash;
GRANT SELECT ON dbo.eventos   TO domingao_dash;
GRANT SELECT, UPDATE ON dbo.cadastros TO domingao_fila;
GO
