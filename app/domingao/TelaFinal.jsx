import { QUANDO, PROXIMO_PASSO } from "@/lib/domingao";
import s from "./tela-final.module.css";

const COR = [s.a, s.b, s.c];

/** Resultado do diagnóstico da campanha. Os textos ficam em lib/domingao.js. */
export default function TelaFinal({ nome, r, compartilhar, reiniciar }) {
  return (
    <div className={s.tela}>
      <section className={s.hero}>
        <div className={s.w}>
          <img className={s.logo} src="/impulso-stone-verde-escuro.svg" alt="Impulso Stone" />
          <p className={s.oi}>Parabéns, <b>{nome}</b>! Seu diagnóstico está pronto.</p>
          <h1>{r.titulo}</h1>
          <p className={s.lead}>Seu momento é <b>{r.momento}</b>, e o seu foco nº 1 agora é <b>{r.foco}</b>.</p>
        </div>
      </section>

      <section className={s.plano}>
        <div className={s.w}>
          <h2>Seu plano para os próximos 7 dias</h2>
          <div className={s.dias} aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => <i key={d} className={COR[r.etapas.findIndex((e) => d >= e.de && d <= e.ate)]}>{d}</i>)}
          </div>
          <div className={s.etapas} style={{ "--colunas": r.etapas.map((e) => `${e.ate - e.de + 1}fr`).join(" ") }}>
            {r.etapas.map((e, i) => (
              <div key={e.quando}><span className={COR[i]}>{e.quando}</span><h3>{e.titulo}</h3><p>{e.texto}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className={s.depois}>
        <div className={s.w}>
          <div><h2>Seu cadastro foi recebido</h2><p><b>{QUANDO}</b>, {PROXIMO_PASSO}</p></div>
          <div className={s.botoes}>
            <button onClick={() => window.print()}>Baixar meu plano em PDF</button>
            <button onClick={compartilhar}>Compartilhar</button>
          </div>
        </div>
      </section>
      <footer className={s.rodape}><span>impulsostone.com.br</span><button onClick={reiniciar}>Refazer diagnóstico</button></footer>
    </div>
  );
}
