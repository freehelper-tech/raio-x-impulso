"use client";

/* Fluxo da campanha Domingão. Cópia do Raio-X (app/page.jsx) SEM Klubs:
   não cria conta, não faz login e não pede senha. Mudanças aqui não afetam a raiz. */
import { useState, useRef, useEffect } from "react";
import {
  QUESTIONS as QUESTIONS_TODAS,
  PERFIL as PERFIL_TODOS,
  cpfValido,
} from "@/lib/diagnostico";
import { montarResultado, celular, emailOk } from "@/lib/domingao";
import TelaFinal from "./TelaFinal";
import s from "./fluxo.module.css";

// A origem é fixa nesta campanha, então a pergunta "como chegou" sai do fluxo.
const PERFIL = PERFIL_TODOS.filter((p) => p.field !== "origem");
const evento = (t) => { try { navigator.sendBeacon("/api/domingao/evento?t=" + t); } catch {} };
const novoId = () => crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));

// Sem a pergunta 3 (faturamento): parecia repetida com a da renda, que a Klubs exige.
const QUESTIONS = QUESTIONS_TODAS.filter((q) => q.id !== 3);
const N_DIAG = QUESTIONS.length; // 7
const N_PERFIL = PERFIL.length; // 3
const TOTAL_Q = N_DIAG + N_PERFIL; // 10

export default function Fluxo() {
  const [pagina, setPagina] = useState("hero");
  // step: 0 = nome | 1..7 = diagnóstico | 8..10 = perfil | "loading" | "captura"
  const [step, setStep] = useState(0);

  const [nome, setNome] = useState("");
  const [respostas, setRespostas] = useState({}); // q1..q8
  const [perfil, setPerfil] = useState({}); // faixaEtaria, renda, segmento, origem

  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cpf, setCpf] = useState("");
  const [lgpd, setLgpd] = useState(false);

  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [laudo, setLaudo] = useState(null);
  const id = useRef(null); // mesmo id em todas as tentativas: não duplica

  const [loadShown, setLoadShown] = useState([]);

  const nomeRef = useRef(null);
  const emailRef = useRef(null);

  useEffect(() => evento("visita"), []);

  /* progresso */
  const progressoPct =
    typeof step === "number" ? (Math.min(Math.max(step - 1, 0), TOTAL_Q) / TOTAL_Q) * 100 : 100;
  const progressoLabel =
    typeof step === "number" && step >= 1 && step <= TOTAL_Q ? `${step} de ${TOTAL_Q}` : "";

  /* ── navegação ── */
  function irParaQuiz() {
    evento("inicio");
    setPagina("quiz");
    setStep(0);
    setTimeout(() => nomeRef.current?.focus(), 60);
  }

  function avancarNome() {
    if (!nome.trim()) return nomeRef.current?.focus();
    setStep(1);
  }

  // diagnóstico (steps 1..7)
  function escolherDiag(qid, valor) {
    setRespostas((p) => ({ ...p, ["q" + qid]: valor }));
    setTimeout(() => setStep(QUESTIONS.findIndex((q) => q.id === qid) + 2), 280);
  }

  // perfil (steps 8..10)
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

  /* ── finaliza: grava o cadastro e só então mostra o resultado ── */
  async function verResultado() {
    if (enviando) return;
    setErro("");
    const em = email.trim().toLowerCase();
    if (!emailOk(em)) {
      setErro("Digite um e-mail válido.");
      return emailRef.current?.focus();
    }
    if (!celular(whatsapp)) return setErro("Digite o seu WhatsApp com DDD. É por ele que a Stone vai te chamar.");
    if (!cpfValido(cpf)) return setErro("Digite um CPF válido.");
    if (!lgpd) return setErro("É preciso aceitar os termos para ver o diagnóstico.");

    setEnviando(true);
    id.current ??= novoId();
    const u = new URLSearchParams(window.location.search);
    const corpo = JSON.stringify({
      id: id.current, nome: nome.trim(), email: em, whatsapp, cpf, lgpd: true, respostas,
      faixaEtaria: perfil.faixaEtaria, renda: perfil.renda, segmento: perfil.segmento,
      utm: { source: u.get("utm_source"), medium: u.get("utm_medium"), campaign: u.get("utm_campaign") },
    });
    let falha = "Muita gente está se cadastrando agora. Seus dados continuam aqui: toque no botão de novo em alguns segundos.";
    let gravou = false;
    for (let t = 0; t < 3 && !gravou; t++) {
      if (t) await new Promise((r) => setTimeout(r, 1500 * t + Math.random() * 1500));
      try {
        const r = await fetch("/api/domingao/cadastro", { method: "POST", headers: { "Content-Type": "application/json" }, body: corpo });
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.ok) gravou = true;
        else if (r.status === 400) { falha = d.erro || "Confira os seus dados."; break; }
      } catch {}
    }
    setEnviando(false);
    if (!gravou) return setErro(falha);

    setLaudo(montarResultado(respostas));
    setPagina("resultado");
    window.scrollTo(0, 0);
  }

  function reiniciar() {
    id.current = null;
    setPagina("hero");
    setStep(0);
    setNome("");
    setRespostas({});
    setPerfil({});
    setEmail("");
    setWhatsapp("");
    setCpf("");
    setLgpd(false);
    setErro("");
    setLaudo(null);
  }

  function compartilhar() {
    const url = typeof window !== "undefined" ? window.location.origin + "/domingao" : "";
    const data = {
      title: "Raio-X do Negócio — Impulso Stone",
      text: "Fiz meu diagnóstico gratuito no Impulso Stone. Descubra também o que está travando o seu negócio!",
      url,
    };
    if (navigator.share) navigator.share(data).catch(() => {});
    else navigator.clipboard?.writeText(url).then(() => alert("Link copiado!"));
  }

  /* ══════════════════ HERO ══════════════════ */
  const Hero = (
    <div className={`page ${pagina === "hero" ? "active" : ""}`} id="page-hero">
      <nav className="hero-nav">
        <div className="logo"><img src="/logo.png" alt="Impulso Stone" /></div>
      </nav>
      <main className="hero-main">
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
          <div className="step-card"><div className="num">3</div><p>Receba na hora o seu plano de 7 dias, de graça</p></div>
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

        {/* diagnóstico 1..7 */}
        {QUESTIONS.map((q, i) =>
          step === i + 1 ? (
            <div className="quiz-step active" key={q.id}>
              <div className="step-num-label">Pergunta {i + 1} de {TOTAL_Q}</div>
              <h2>{q.label}</h2>
              {q.sub && <p className="sub">{q.sub}</p>}
              <div className="options">
                {q.options.map((opt) => (
                  <button key={opt.value}
                    className={`opt-btn ${s.op} ${respostas["q" + q.id] === opt.value ? "selected" : ""}`}
                    onClick={() => escolherDiag(q.id, opt.value)}>
                    <span className="opt-letra">{opt.letra}</span>{opt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null
        )}

        {/* perfil 8..10 */}
        {perfilAtual && (
          <div className="quiz-step active" key={perfilAtual.field}>
            <div className="step-num-label">Pergunta {step} de {TOTAL_Q}</div>
            <h2>{perfilAtual.label}</h2>
            {perfilAtual.sub && <p className="sub">{perfilAtual.sub}</p>}
            <div className="options">
              {perfilAtual.options.map((opt) => (
                <button key={opt}
                  className={`opt-btn ${s.op} ${perfil[perfilAtual.field] === opt ? "selected" : ""}`}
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
              <div className={`loading-item ${loadShown.includes("li4") ? "show" : ""}`}><span className="ck">✓</span> Montando seu plano de 7 dias</div>
            </div>
          </div>
        )}

        {/* captura: contato + CPF */}
        {step === "captura" && (
          <div className="quiz-step active">
            <div className="step-num-label">Falta só um passo 🎉</div>
            <h2>{nome.trim()}, seu diagnóstico já está pronto!</h2>
            <p className="sub">Preencha para ver o resultado e garantir o seu cadastro gratuito no <strong>Impulso Stone</strong>.</p>
            <div className="campos-captura">
              <input ref={emailRef} className="input-email" type="email" placeholder="seuemail@exemplo.com"
                autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && verResultado()} />
              <input className="input-email" type="tel" placeholder="WhatsApp com DDD"
                autoComplete="tel" value={whatsapp} onChange={(e) => setWhatsapp(maskWhatsapp(e.target.value))} />
              <input className="input-email" type="tel" inputMode="numeric" placeholder="Seu CPF"
                value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))}
                onKeyDown={(e) => e.key === "Enter" && verResultado()} />
            </div>
            <p className="senha-hint">O CPF é usado só para criar o seu cadastro no Impulso Stone.</p>
            <div className="lgpd">
              <input id="lgpd" type="checkbox" checked={lgpd} onChange={(e) => setLgpd(e.target.checked)} />
              <label htmlFor="lgpd">
                Autorizo a Stone e o Impulso Stone a usar meus dados para gerar o diagnóstico, criar meu
                cadastro no Impulso Stone e me enviar mensagens do programa por WhatsApp e e-mail,
                conforme a LGPD.
              </label>
            </div>
            <div className="erro-msg">{erro}</div>
            <button className="btn-continuar" onClick={verResultado} disabled={enviando}>
              {enviando ? "Salvando seu cadastro..." : "Ver meu diagnóstico →"}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  /* ══════════════════ RESULTADO ══════════════════ */
  const Resultado = laudo && (
    <div className={`page ${pagina === "resultado" ? "active" : ""}`} id="page-resultado">
      <TelaFinal nome={nome.trim()} r={laudo} compartilhar={compartilhar} reiniciar={reiniciar} />
    </div>
  );

  return (<>{Hero}{Quiz}{Resultado}</>);
}
