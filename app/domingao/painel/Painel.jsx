"use client";
import { useEffect, useRef, useState } from "react";
import { QUESTIONS, TEMA_INFO } from "@/lib/diagnostico";
import s from "./painel.module.css";

const ESTAGIO = Object.fromEntries(QUESTIONS[1].options.map((o) => [o.value, o.label]));
const n = (v) => Number(v || 0).toLocaleString("pt-BR");
const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "–");
const fone = (v) => String(v).replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");

function Barras({ titulo, itens, rotulo = (k) => k }) {
  const max = Math.max(1, ...itens.map((i) => i.n));
  return (
    <section className={s.bloco}>
      <h2>{titulo}</h2>
      {itens.length === 0 && <p className={s.vazio}>Sem dados ainda.</p>}
      {itens.map((i) => (
        <div className={s.linha} key={i.k}><span>{rotulo(i.k)}</span><b>{n(i.n)}</b><i style={{ width: `${(i.n / max) * 100}%` }} /></div>
      ))}
    </section>
  );
}

export default function Painel() {
  const [senha, setSenha] = useState("");
  const [ok, setOk] = useState(false);
  const [d, setD] = useState(null);
  const [erro, setErro] = useState("");
  const atual = useRef("");

  async function buscar(sn) {
    try {
      const r = await fetch("/api/domingao/painel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senha: sn }) });
      const j = await r.json();
      if (j.ok) { atual.current = sn; setD(j); setOk(true); setErro(""); }
      else { setErro(j.erro); if (r.status === 401) setOk(false); }
    } catch { setErro("Sem conexão. Tentando de novo..."); }
  }
  useEffect(() => {
    if (!ok) return;
    const t = setInterval(() => buscar(atual.current), 15000);
    return () => clearInterval(t);
  }, [ok]);

  if (!ok) return (
    <main className={s.entrada}>
      <form onSubmit={(e) => { e.preventDefault(); buscar(senha); }}>
        <img src="/logo.png" alt="Impulso Stone" />
        <h1>Painel do Domingão</h1>
        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <button>Entrar</button>
        <p role="alert">{erro}</p>
      </form>
    </main>
  );

  const maxMin = Math.max(1, ...d.minutos.map((m) => m.n));
  return (
    <main className={s.painel}>
      <header><h1>Domingão: Raio-X do Negócio</h1><p>Atualizado às {new Date(d.em).toLocaleTimeString("pt-BR")}. Atualiza sozinho a cada 15 segundos.</p>{erro && <p role="alert" className={s.alerta}>{erro}</p>}</header>
      <div className={s.numeros}>
        <div><span>Aberturas da página</span><b>{n(d.visitas)}</b></div>
        <div><span>Começaram</span><b>{n(d.inicios)}</b><small>{pct(d.inicios, d.visitas)} das aberturas</small></div>
        <div><span>Cadastros</span><b>{n(d.total)}</b><small>{pct(d.total, d.inicios)} de quem começou</small></div>
        <div><span>Últimos 5 minutos</span><b>{n(d.ult5)}</b><small>cadastros</small></div>
      </div>
      <section className={s.bloco}>
        <h2>Cadastros por minuto, última hora</h2>
        {d.minutos.length === 0 ? <p className={s.vazio}>Nenhum cadastro na última hora.</p> : (
          <div className={s.minutos}>{d.minutos.map((m) => <div key={m.minuto} title={`${m.minuto.slice(11)}: ${m.n}`}><i style={{ height: `calc((100% - 36px) * ${m.n / maxMin})` }} /><span>{m.minuto.slice(11)}</span></div>)}</div>
        )}
      </section>
      <div className={s.colunas}>
        <Barras titulo="Momento do negócio" itens={d.estagios} rotulo={(k) => ESTAGIO[k] || k} />
        <Barras titulo="Principal desafio" itens={d.temas} rotulo={(k) => TEMA_INFO[k]?.titulo || k} />
        <Barras titulo="Segmento" itens={d.segmentos} />
      </div>
      <section className={s.bloco}>
        <h2>Últimos cadastros (até 200)</h2>
        <div className={s.rolar}><table><thead><tr><th>Quando</th><th>Nome</th><th>WhatsApp</th><th>E-mail</th><th>Segmento</th><th>Momento</th></tr></thead>
          <tbody>{d.ultimos.map((u, i) => <tr key={i}><td>{u.quando.slice(8, 10)}/{u.quando.slice(5, 7)} {u.quando.slice(11)}</td><td>{u.nome}</td><td>{fone(u.whatsapp)}</td><td>{u.email}</td><td>{u.segmento}</td><td>{ESTAGIO[u.q2] || u.q2}</td></tr>)}</tbody></table></div>
      </section>
    </main>
  );
}
