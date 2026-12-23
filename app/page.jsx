"use client";

import { useState, useRef } from "react";
import {
  QUESTIONS,
  PERFIL,
  calcular,
  montarLaudo,
  cpfValido,
} from "@/lib/diagnostico";
import { montarTrilha } from "@/lib/conteudos";

// Avisos do resultado quando a conta na comunidade NÃO foi criada agora.
// A Klubs exige e-mail, CPF e WhatsApp únicos: se algum já existe, a pessoa
// entra com o cadastro antigo ou refaz esta etapa com outros dados.
const AVISOS_CONTA = {
  jaexiste: {
    ico: "🔑",
    titulo: "Esse e-mail já está cadastrado na comunidade",
    texto: "Para acessar os conteúdos, entre com esse e-mail e a senha que você já usa lá. Se não lembrar da senha, use “esqueci minha senha” na tela de login. Se preferir, refaça o cadastro com outro e-mail.",
    botao: "Usar outro e-mail",
  },
  telexiste: {
    ico: "🔑",
    titulo: "Esse WhatsApp já está cadastrado na comunidade",
    texto: "Para acessar os conteúdos, entre com o e-mail e a senha do seu cadastro anterior. Se não lembrar da senha, use “esqueci minha senha” na tela de login. Se preferir, refaça o cadastro com outro WhatsApp.",
    botao: "Usar outro WhatsApp",
  },
  cpfexiste: {
    ico: "🔑",
    titulo: "Esse CPF já está cadastrado na comunidade",
    texto: "Para acessar os conteúdos, entre com o e-mail e a senha do seu cadastro anterior. Se não lembrar da senha, use “esqueci minha senha” na tela de login. Se digitou o CPF errado, corrija e tente de novo.",
    botao: "Corrigir meus dados",
  },
  falhou: {
    ico: "⚠️",
    titulo: "Não conseguimos criar seu acesso à comunidade agora",
    texto: "Seu diagnóstico está pronto aqui embaixo. Para entrar na comunidade, confira seus dados e tente de novo em alguns minutos.",
    botao: "Tentar de novo",
  },
};

const N_DIAG = QUESTIONS.length; // 8
const N_PERFIL = PERFIL.length; // 4
const TOTAL_Q = N_DIAG + N_PERFIL; // 12

export default function Home() {
  const [pagina, setPagina] = useState("hero");
  // step: 0 = nome | 1..8 = diagnóstico | 9..12 = perfil | "loading" | "captura"
  const [step, setStep] = useState(0);

  const [nome, setNome] = useState("");
  const [respostas, setRespostas] = useState({}); // q1..q8
  const [perfil, setPerfil] = useState({}); // faixaEtaria, renda, segmento, origem

  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cpf, setCpf] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [lgpd, setLgpd] = useState(false);

  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [laudo, setLaudo] = useState(null);
  const [diagId, setDiagId] = useState(null);
  const salvo = useRef({ email: "", id: null }); // diagnóstico já gravado nesta sessão
  // "criada" = conta nova (login automático) | "jaexiste" | "cpfexiste" | "falhou" | null
  const [conta, setConta] = useState(null);
  const [dataLaudo, setDataLaudo] = useState("");

  const [loadShown, setLoadShown] = useState([]);

  const nomeRef = useRef(null);
  const emailRef = useRef(null);

  /* progresso */
  const progressoPct =
    typeof step === "number" ? (Math.min(Math.max(step - 1, 0), TOTAL_Q) / TOTAL_Q) * 100 : 100;
  const progressoLabel =
    typeof step === "number" && step >= 1 && step <= TOTAL_Q ? `${step} de ${TOTAL_Q}` : "";

  /* ── navegação ── */
  function irParaQuiz() {
    setPagina("quiz");
    setStep(0);
    setTimeout(() => nomeRef.current?.focus(), 60);
  }

  function avancarNome() {
    if (!nome.trim()) return nomeRef.current?.focus();
    setStep(1);
  }

  // diagnóstico (steps 1..8)
  function escolherDiag(qid, valor) {
    setRespostas((p) => ({ ...p, ["q" + qid]: valor }));
    setTimeout(() => setStep(qid < N_DIAG ? qid + 1 : N_DIAG + 1), 280);
  }

  // perfil (steps 9..12)
  function escolherPerfil(field, valor) {
    setPerfil((p) => ({ ...p, [field]: valor }));
    setTimeout(() => {
      if (step < TOTAL_Q) setStep(step + 1);
      else iniciarLoading();
    }, 280);
  }

  function voltar() {
    if (typeof step === "number" && step > 0) setStep(step - 1);
    else if (step === 0) setPagina("hero");
    else setStep(TOTAL_Q); // de loading/captura volta pra última pergunta
  }

  function iniciarLoading() {
    setStep("loading");
    setLoadShown([]);
    ["li1", "li2", "li3", "li4"].forEach((id, i) => {
      setTimeout(() => setLoadShown((s) => [...s, id]), 500 + i * 650);
    });
    setTimeout(() => {
      setStep("captura");
      setTimeout(() => emailRef.current?.focus(), 60);
    }, 500 + 4 * 650 + 700);
  }

  /* ── máscaras ── */
  function maskWhatsapp(v) {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d.replace(/(\d{0,2})/, "($1");
    if (d.length <= 6) return d.replace(/(\d{2})(\d{0,4})/, "($1) $2");
    if (d.length <= 10) return d.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
    return d.replace(/(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3");
  }
  function maskCpf(v) {
    return v
      .replace(/\D/g, "")
      .slice(0, 11)
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  }

  /* ── finaliza: cria conta na comunidade + mostra resultado ── */
  async function verResultado() {
    setErro("");
    const em = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      setErro("Digite um e-mail válido.");
      return emailRef.current?.focus();
    }
    const wa = whatsapp.replace(/\D/g, "");
    if (whatsapp && ![10, 11].includes(wa.length)) return setErro("Digite um WhatsApp válido com DDD.");
    if (!cpfValido(cpf)) return setErro("Digite um CPF válido.");
    if (senha.length < 8) return setErro("Crie uma senha de acesso com pelo menos 8 caracteres.");
    if (!lgpd) return setErro("É preciso aceitar os termos para ver o diagnóstico.");

    const resultado = calcular(respostas);
    const l = montarLaudo(nome.trim(), respostas, resultado);
    setLaudo(l);
    setDataLaudo(
      new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })
    );

    setEnviando(true);
    // 1) grava o lead na nossa base (sem CPF/senha)
    let idSalvo = salvo.current.email === em ? salvo.current.id : null;
    if (!idSalvo) try {
      const r = await fetch("/api/diagnostico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // só e-mail + respostas: nome/WhatsApp/CPF/senha não vão para a nossa base
        body: JSON.stringify({ email: em, lgpd: true, respostas }),
      });
      const d = await r.json().catch(() => ({}));
      if (d?.id) { setDiagId(d.id); idSalvo = d.id; salvo.current = { email: em, id: d.id }; }
    } catch {}

    // 2) cria o membro na comunidade (Klubs) com tudo que já coletamos
    let situacao = "falhou";
    try {
      const rk = await fetch("/api/klubs/criar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nome.trim(),
          email: em,
          whatsapp,
          senha,
          cpf,
          origem: perfil.origem,
          faixaEtaria: perfil.faixaEtaria,
          renda: perfil.renda,
          segmento: perfil.segmento,
          diagId: idSalvo,
          respostas,
        }),
      });
      const dk = await rk.json().catch(() => ({}));
      if (dk?.criado) situacao = "criada";
      else if (dk?.jaExiste) situacao = "jaexiste";
      else if (dk?.cpfJaExiste) situacao = "cpfexiste";
      else if (dk?.telJaExiste) situacao = "telexiste";
    } catch {}
    setConta(situacao);

    setEnviando(false);
    setPagina("resultado");
    window.scrollTo(0, 0);
  }

  // Volta só para a etapa de cadastro (mantém as respostas) para tentar com outros dados.
  function voltarCadastro() {
    setErro("");
    setConta(null);
    setPagina("quiz");
    setStep("captura");
    window.scrollTo(0, 0);
  }

  function reiniciar() {
    salvo.current = { email: "", id: null };
    setPagina("hero");
    setStep(0);
    setNome("");
    setRespostas({});
    setPerfil({});
    setConta(null);
    setEmail("");
    setWhatsapp("");
    setCpf("");
    setSenha("");
    setMostrarSenha(false);
    setLgpd(false);
    setErro("");
    setLaudo(null);
    setDiagId(null);
  }

  function compartilhar() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const data = {
      title: "Raio-X do Negócio — Impulso Stone",
      text: "Fiz meu diagnóstico gratuito no Impulso Stone. Descubra também o que está travando o seu negócio!",
      url,
    };
    if (navigator.share) navigator.share(data).catch(() => {});
    else navigator.clipboard?.writeText(url).then(() => alert("Link copiado!"));
  }

  // CTA da comunidade: SSO gerado no servidor (cai logado direto nos cursos)
  // Sem dados pessoais na URL: a identidade vem de um cookie seguro gravado pelo
  // servidor quando a conta é criada. Quem já era membro cai na tela de login.
  const linkComunidade = "/api/klubs/sso";
  // Mentora virtual (Lumi) — mesmo SSO; dest permite direcionar depois se houver rota própria
  const linkMentor = `${linkComunidade}?dest=mentor`;

  // Vídeo específico: SSO com deep-link (a pessoa cai logada direto no vídeo)
  const linkVideo = (path) => `${linkComunidade}?path=${encodeURIComponent(path)}`;

  // Lista de vídeos do laudo, escolhida pelas respostas (gatilhos incluídos)
  const trilha = laudo
    ? montarTrilha(respostas, laudo.tema, laudo.top3.map((t) => t.tema))
    : [];

  /* ══════════════════ HERO ══════════════════ */
  const Hero = (
    <div className={`page ${pagina === "hero" ? "active" : ""}`} id="page-hero">
      <nav className="hero-nav">
        <div className="logo"><img src="/logo.png" alt="Impulso Stone" /></div>
      </nav>
      <main className="hero-main">
        <span className="badge-gratuito">100% gratuito</span>
        <h1>Descubra o que está <em>travando</em><br />o seu negócio</h1>
        <p>
          Responda algumas perguntas rápidas e receba um diagnóstico personalizado com os
          principais pontos de atenção do seu negócio — e um plano simples para melhorar em 7 dias.
        </p>
        <button className="btn-primary" onClick={irParaQuiz}>Fazer meu Raio-X gratuito →</button>
        <div className="hero-stats">
          <div><strong>3 min</strong><span>para completar</span></div>
          <div><strong>{TOTAL_Q}</strong><span>perguntas</span></div>
          <div><strong>100%</strong><span>personalizado</span></div>
        </div>
      </main>
      <section className="como-funciona">
        <h2>Como funciona</h2>
        <div className="steps-grid">
          <div className="step-card"><div className="num">1</div><p>Responda perguntas simples sobre o seu negócio</p></div>
          <div className="step-card"><div className="num">2</div><p>Nossa análise identifica seus principais pontos de atenção</p></div>
          <div className="step-card"><div className="num">3</div><p>Receba seu plano e entre na comunidade já com acesso liberado</p></div>
        </div>
      </section>
    </div>
  );

  /* ══════════════════ QUIZ ══════════════════ */
  const perfilAtual = typeof step === "number" && step > N_DIAG && step <= TOTAL_Q ? PERFIL[step - N_DIAG - 1] : null;

  const Quiz = (
    <div className={`page ${pagina === "quiz" ? "active" : ""}`} id="page-quiz">
      <header className="quiz-header">
        <div className="logo"><img src="/logo.png" alt="Impulso Stone" /></div>
        <div className="progress-wrapper">
          <div className="progress-label">{progressoLabel}</div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${progressoPct}%` }} /></div>
        </div>
        <button className="btn-voltar" onClick={voltar}>← Voltar</button>
      </header>

      <div className="quiz-body">
        {/* nome */}
        {step === 0 && (
          <div className="quiz-step active">
            <div className="step-num-label">Antes de começar</div>
            <h2>Como você se chama?</h2>
            <p className="sub">Vamos personalizar o seu diagnóstico</p>
            <input ref={nomeRef} className="input-text" type="text" placeholder="Seu primeiro nome"
              autoComplete="given-name" value={nome} onChange={(e) => setNome(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && avancarNome()} />
            <button className="btn-continuar" onClick={avancarNome}>Começar →</button>
          </div>
        )}

        {/* diagnóstico 1..8 */}
        {QUESTIONS.map((q) =>
          step === q.id ? (
            <div className="quiz-step active" key={q.id}>
              <div className="step-num-label">Pergunta {q.id} de {TOTAL_Q}</div>
              <h2>{q.label}</h2>
              {q.sub && <p className="sub">{q.sub}</p>}
              <div className="options">
                {q.options.map((opt) => (
                  <button key={opt.value}
                    className={`opt-btn ${respostas["q" + q.id] === opt.value ? "selected" : ""}`}
                    onClick={() => escolherDiag(q.id, opt.value)}>
                    <span className="opt-letra">{opt.letra}</span>{opt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null
        )}

        {/* perfil 9..12 */}
        {perfilAtual && (
          <div className="quiz-step active" key={perfilAtual.field}>
            <div className="step-num-label">Pergunta {step} de {TOTAL_Q}</div>
            <h2>{perfilAtual.label}</h2>
            {perfilAtual.sub && <p className="sub">{perfilAtual.sub}</p>}
            <div className="options">
              {perfilAtual.options.map((opt) => (
                <button key={opt}
                  className={`opt-btn ${perfil[perfilAtual.field] === opt ? "selected" : ""}`}
                  onClick={() => escolherPerfil(perfilAtual.field, opt)}>
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* loading */}
        {step === "loading" && (
          <div className="quiz-step active">
            <div className="step-num-label">Aguarde</div>
            <h2>Analisando seu negócio...</h2>
            <div className="loading-dots"><span /><span /><span /></div>
            <div className="loading-items">
              <div className={`loading-item ${loadShown.includes("li1") ? "show" : ""}`}><span className="ck">✓</span> Verificando perfil financeiro</div>
              <div className={`loading-item ${loadShown.includes("li2") ? "show" : ""}`}><span className="ck">✓</span> Analisando pontos de atenção</div>
              <div className={`loading-item ${loadShown.includes("li3") ? "show" : ""}`}><span className="ck">✓</span> Gerando diagnóstico personalizado</div>
              <div className={`loading-item ${loadShown.includes("li4") ? "show" : ""}`}><span className="ck">✓</span> Preparando seu acesso à comunidade</div>
            </div>
          </div>
        )}

        {/* captura: contato + CPF + senha */}
        {step === "captura" && (
          <div className="quiz-step active">
            <div className="step-num-label">Falta só um passo 🎉</div>
            <h2>{nome.trim()}, seu diagnóstico já está pronto!</h2>
            <p className="sub">Preencha para ver seu resultado e <strong>já entrar na comunidade — sem precisar fazer login depois</strong>.</p>
            <div className="campos-captura">
              <input ref={emailRef} className="input-email" type="email" placeholder="seuemail@exemplo.com"
                autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && verResultado()} />
              <input className="input-email" type="tel" placeholder="WhatsApp com DDD (opcional)"
                autoComplete="tel" value={whatsapp} onChange={(e) => setWhatsapp(maskWhatsapp(e.target.value))} />
              <input className="input-email" type="tel" inputMode="numeric" placeholder="Seu CPF"
                value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} />
              <div className="campo-senha">
                <input className="input-email" type={mostrarSenha ? "text" : "password"}
                  placeholder="Crie uma senha de acesso" autoComplete="new-password"
                  value={senha} onChange={(e) => setSenha(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && verResultado()} />
                <button type="button" className="toggle-senha" onClick={() => setMostrarSenha((v) => !v)}>
                  {mostrarSenha ? "ocultar" : "mostrar"}
                </button>
              </div>
            </div>
            <p className="senha-hint">Guarde essa senha: é ela que garante seu acesso à comunidade sempre que você voltar.</p>
            <div className="lgpd">
              <input id="lgpd" type="checkbox" checked={lgpd} onChange={(e) => setLgpd(e.target.checked)} />
              <label htmlFor="lgpd">
                Autorizo o Impulso Stone a usar meus dados para me enviar o diagnóstico e conteúdos do
                programa, e a criar meu acesso à Comunidade Impulso, conforme a LGPD.
              </label>
            </div>
            <div className="erro-msg">{erro}</div>
            <button className="btn-continuar" onClick={verResultado} disabled={enviando}>
              {enviando ? "Gerando seu acesso..." : "Ver meu diagnóstico e liberar acesso →"}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  /* ══════════════════ RESULTADO ══════════════════ */
  const Resultado = laudo && (
    <div className={`page ${pagina === "resultado" ? "active" : ""}`} id="page-resultado">
      <div className="resultado-topbar">
        <div className="logo"><img src="/logo.png" alt="Impulso Stone" /></div>
        <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
          <button className="btn-share" onClick={compartilhar}>Compartilhar</button>
          <button className="btn-salvar" onClick={() => window.print()}>↓ Salvar diagnóstico</button>
        </div>
      </div>

      <div className="laudo-wrap">
        <div className="laudo-card">
          <div className="laudo-topo">
            <div>
              <div className="logo" style={{ marginBottom: "0.4rem" }}><img src="/logo.png" alt="Impulso Stone" /></div>
              <div style={{ fontSize: "0.82rem", opacity: 0.6 }}>Raio-X do Negócio</div>
            </div>
            <div className="meta">
              <div>{dataLaudo}</div><div>Diagnóstico gratuito</div><div><strong>Impulso Stone</strong></div>
            </div>
          </div>

          <div className="laudo-corpo">
            {/* Header encorajador — pouco texto, tom de "você já está à frente" */}
            <span className={`res-badge ${laudo.classe}`}>{laudo.badge}</span>
            <h2 className="res-parabens">Parabéns, {nome.trim()}! 🎉</h2>
            <p className="res-encoraja">
              Só de fazer esse diagnóstico, você já está <strong>à frente de muita gente</strong>.
              Falta pouco pra faturar mais e crescer — e o caminho começa aqui.
            </p>

            {/* Foco único */}
            <div className={`foco-unico ${laudo.classe}`}>
              <div className="fu-label">Seu foco nº 1 agora</div>
              <div className="fu-titulo" dangerouslySetInnerHTML={{ __html: laudo.titulo }} />
              <p className="fu-resumo">{laudo.resumo}</p>
            </div>

            {/* Roadmap / barra de progresso alinhada ao plano de 7 dias */}
            <div className={`roadmap ${laudo.classe}`}>
              <div className="rm-head">
                <span className="rm-label">Seu plano de 7 dias para {laudo.desafio}</span>
                <span className="rm-count">0 / 3 passos</span>
              </div>
              <div className="rm-bar"><i /><i /><i /></div>
              <div className="rm-steps">
                {laudo.acoes.map((a, i) => (
                  <div className="rm-step" key={i}>
                    <div className="rm-n">{i + 1}</div>
                    <div className="rm-txt"><strong>{a.titulo}</strong><p>{a.texto}</p></div>
                  </div>
                ))}
              </div>
              <p className="rm-foot">Complete esses 3 passos e você já sente a diferença no seu negócio.</p>
            </div>

            {/* Aviso: salvar o PDF antes de navegar (os links levam pra comunidade) */}
            <div className="salvar-aviso">
              <span className="sa-ico">📌</span>
              <div className="sa-txt">
                <strong>Antes de continuar, salve esse direcionamento!</strong>
                <p>Baixe seu diagnóstico em PDF pra não perder seu plano e seus vídeos ao sair desta página.</p>
              </div>
              <button className="sa-btn" onClick={() => window.print()}>↓ Baixar em PDF</button>
            </div>

            {/* Vídeos da comunidade em 3 duplas — a pessoa entra logada direto no vídeo */}
            {trilha.length > 0 && (
              <div className="bloco-extra">
                {[
                  { itens: trilha.slice(0, 2), texto: "Você pode começar com esses vídeos aqui 👇" },
                  { itens: trilha.slice(2, 4), texto: "Depois, dê sequência e aprofunde com esses dois:" },
                  { itens: trilha.slice(4, 6), texto: "E quando estiver mais avançado, feche com esses:" },
                ].map(
                  (g, gi) =>
                    g.itens.length > 0 && (
                      <div className="video-grupo" key={gi}>
                        <p className="vg-texto">{g.texto}</p>
                        <div className="videos-grid">
                          {g.itens.map((v, i) => (
                            <a className="video-card" key={i} href={linkVideo(v.url)} target="_blank" rel="noreferrer">
                              <span className="vc-play">▶</span>
                              <span className="vc-txt">
                                <strong>{v.titulo}</strong>
                                <span className="vc-dur">{v.min} min{v.label === "Comece por este" ? " · escolhido pelas suas respostas" : ""}</span>
                              </span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )
                )}
              </div>
            )}

            {/* CTAs: comunidade do segmento + mentora virtual */}
            {AVISOS_CONTA[conta] && (
              <div className="salvar-aviso">
                <span className="sa-ico">{AVISOS_CONTA[conta].ico}</span>
                <div className="sa-txt">
                  <strong>{AVISOS_CONTA[conta].titulo}</strong>
                  <p>{AVISOS_CONTA[conta].texto}</p>
                </div>
                <button type="button" className="sa-btn" onClick={voltarCadastro}>
                  {AVISOS_CONTA[conta].botao}
                </button>
              </div>
            )}
            <div className="cta-group">
              <a className="btn-comunidade cta-full" href={linkComunidade} target="_blank" rel="noreferrer">
                Entrar na comunidade{perfil.segmento ? ` de ${perfil.segmento}` : ""} →
              </a>
              <a className="btn-mentor cta-full" href={linkMentor} target="_blank" rel="noreferrer">
                💬 Tirar dúvidas com a Lumi, sua mentora virtual
              </a>
            </div>
          </div>

          <div className="laudo-rodape">
            <div>
              <div className="logo"><img src="/logo.png" alt="Impulso Stone" /></div>
              <p>Programa de educação e mentoria para empreendedores</p>
            </div>
            <div className="cta">impulsostone.com.br</div>
          </div>
        </div>

        <button onClick={reiniciar} style={{ display: "block", margin: "1.5rem auto 0", background: "none", border: "none", color: "#999", fontSize: "0.85rem", cursor: "pointer" }}>
          Refazer diagnóstico
        </button>
      </div>
    </div>
  );

  return (<>{Hero}{Quiz}{Resultado}</>);
}
