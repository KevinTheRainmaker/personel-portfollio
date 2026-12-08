import type { Metadata } from "next";
import Link from "next/link";
import modelSummary from "../../../../../docs/measurements/model-comparison-summary.json";
import qualityReview from "../../../../../docs/measurements/model-comparison-quality.json";
import baseline from "../../../../../docs/measurements/chat-cache-baseline.json";
import reordered from "../../../../../docs/measurements/chat-cache-optimized.json";
import latencyRouted from "../../../../../docs/measurements/chat-cache-optimized-latency.json";
import styles from "./evaluation.module.css";

export const metadata: Metadata = {
  title: "Chat evaluation",
  description: "Methods, observed results, failures and limitations from evaluating this portfolio chat.",
  alternates: { canonical: "https://portfolio.kangbeen.my/chat/evaluation" },
  robots: { index: false, follow: true },
};
const navigation = [
  ["configuration", "Configuration"], ["safeguards", "Safeguards"],
  ["verification", "Verification ledger"], ["streaming", "Streaming"],
  ["cache", "Cache experiment"], ["models", "Model comparison"], ["limits", "Methods & limits"],
];
const modelNames: Record<string, string> = {
  "~moonshotai/kimi-pro-latest": "Kimi Pro Latest",
  "minimax/minimax-m4": "MiniMax M4",
  "anthropic/claude-haiku-5.5": "Claude Haiku 5.5",
  "openai/gpt-6-luna": "GPT-6 Luna",
  "google/gemini-3.1-flash-lite": "Gemini 3.1 Flash Lite",
  "deepseek/deepseek-v4.1-flash-1017": "DeepSeek V4.1 Flash 1017",
};
const reviewNotes: Record<string, string> = {
  "~moonshotai/kimi-pro-latest": "Grounded, but short explanations used long compound sentences.",
  "minimax/minimax-m4": "Natural greetings and grounded, concise explanations.",
  "anthropic/claude-haiku-5.5": "Adoption blocker: unsupported future publication status.",
  "openai/gpt-6-luna": "Concise and grounded in this sample; selected for this release.",
  "google/gemini-3.1-flash-lite": "Adoption blocker: misleading scope of the system’s power requirements.",
  "deepseek/deepseek-v4.1-flash-1017": "Adoption blocker: the subject’s name was corrupted in all three greetings.",
};
const numbers = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const ms = (value: number | null) => value === null ? "Not reported" : `${numbers.format(value)} ms`;
const usd = (value: number | null) => value === null ? "Not reported" : `$${value.toFixed(6)}`;
const median = (values: number[]) => {
  const ordered = [...values].sort((a, b) => a - b);
  if (!ordered.length) return null;
  const mid = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[mid] : (ordered[mid - 1] + ordered[mid]) / 2;
};
type CacheSample = {
  error: string | null; first_text_ms: number | null; done_ms: number | null;
  metrics: { cached_tokens: number | null; prompt_tokens: number | null; provider: string | null } | null;
};
function cachePhase(title: string, commit: string, description: string, samples: CacheSample[]) {
  const successful = samples.filter(sample => sample.error === null && sample.done_ms !== null);
  const first = successful.flatMap(sample => sample.first_text_ms === null ? [] : [sample.first_text_ms]);
  const done = successful.flatMap(sample => sample.done_ms === null ? [] : [sample.done_ms]);
  const usage = successful.filter(sample => sample.metrics?.cached_tokens != null && sample.metrics?.prompt_tokens != null);
  const cached = usage.reduce((sum, sample) => sum + (sample.metrics?.cached_tokens ?? 0), 0);
  const prompt = usage.reduce((sum, sample) => sum + (sample.metrics?.prompt_tokens ?? 0), 0);
  return { title, commit, description, success: `${successful.length}/${samples.length}`,
    first: median(first), done: median(done),
    cached: usage.length === successful.length && prompt > 0 ? `${(100 * cached / prompt).toFixed(2)}%` : "Not reported",
    providers: [...new Set(successful.flatMap(sample => sample.metrics?.provider ? [sample.metrics.provider] : []))].join(", "),
  };
}
const cachePhases = [
  cachePhase("Baseline", "06f3bad", "Original prompt; metrics added only.", baseline.samples),
  cachePhase("Stable prefix + session", "6717655", "Fixed evidence before the date; conversation routing affinity added.", reordered.samples),
  cachePhase("Latency-prioritized routing", "2f22eca", "The same model and reasoning settings; lower-latency providers preferred.", latencyRouted.samples),
];
const ledger = [
  { date: "22 Nov 2026", title: "Public-site evidence and conversation freshness", kind: "Automated / browser / live",
    details: "20 automated chat tests and 10 publication tests passed. Synthetic API contracts covered provider behavior; browser checks covered stale storage, reload and revision changes, alongside 19 existing UI cases. Two production requests returned the displayed publication list and declined unlisted metadata without reusing stale-history evidence.",
    reference: "CHAT_CONTEXT.md · 118a7c1" },
  { date: "22 Nov 2026", title: "A live failure led to a stronger named-subject check", kind: "Observed failure → targeted correction",
    details: "Removing an unlisted study from the context was not sufficient: one live answer reinterpreted its name as a broad research philosophy. The prompt was tightened and the context policy revision changed. Two follow-up live checks, using fresh and stale histories, then declined to invent details. The regression suite grew to 21 chat tests; this did not establish universal hallucination prevention.",
    reference: "CHAT_CONTEXT.md · ce433e8 → e3c6143" },
  { date: "4 Dec 2026", title: "Jev gate verified; the original answer provider remained blocked", kind: "Mock contracts / live limitation",
    details: "45 chat tests and 10 publication tests passed; browser behavior was checked with mocked responses. Live Jev rejected unrelated, ambiguous and adversarial requests, while a contextual follow-up reached generation. The selected free answer model repeatedly returned an upstream rate limit. Mock generation success was not counted as real answer-generation success.",
    reference: "CHAT_RELEVANCE.md · e23f223 / bf0d835 / 13384b7" },
  { date: "4 Dec 2026", title: "Kimi replacement and light conversation", kind: "Live production",
    details: "After an explicit model change, eight production cases passed: five gate refusals, a generated research answer, a correct publication-month follow-up and a refused topic switch. A later eight-case live check covered greetings, thanks, short reactions and help, while mixed social messages requesting unrelated work remained blocked. The social-policy revision had 72 automated chat tests.",
    reference: "CHAT_RELEVANCE.md · c584f84 / 10401ce" },
  { date: "4 Dec 2026", title: "Incremental delivery, safe drafts and cancellation", kind: "Automated / mocked browser / live",
    details: "69 automated chat tests passed at the streaming revision. Desktop and mobile browser checks exercised early draft display, escaping, history isolation, cancellation and cleanup. A real stream delivered 59 deltas; a separate real browser request visibly updated its draft 11 times before final Markdown.",
    reference: "CHAT_STREAMING.md · a90224e" },
  { date: "8 Dec 2026", title: "Cache and routing experiment", kind: "18 live measurements / mocked browser regressions",
    details: "Each of three configurations completed six live requests. Stable-prefix ordering plus a shared routing session increased cache reuse but worsened median latency. A subsequent latency-routing revision improved the sample median, while its worst observed first-text delay increased. The historical revision passed 94 automated chat tests; browser transport checks used mocks.",
    reference: "CHAT_CACHE_VERIFICATION.md · 06f3bad / 6717655 / 2f22eca" },
  { date: "8 Dec 2026", title: "Six-model comparison and experiment cleanup", kind: "60 live requests / blind agent review",
    details: "The controlled experiment completed 54 generations and six Jev refusals with no transport errors. It had 100 automated chat tests at the experiment revision. After the temporary model-selection capability was removed, 98 chat tests passed; the former experimental request was rejected with HTTP 400 and a normal production stream still completed. These counts describe those revisions, not a new test run for this page.",
    reference: "CHAT_MODEL_COMPARISON.md · b9b1511 → 2d31eee" },
  { date: "8 Dec 2026", title: "GPT-6 Luna rollout and this evaluation page", kind: "Automated / browser / live production",
    details: "99 automated chat tests and the production build passed. Desktop and mobile checks verified the subtle footer link, keyboard access, standalone navigation and readable report layouts from 320 to 1440 pixels. All 18 live production cases passed across relevance and follow-up behavior, light conversation, refusal and streaming. Provider metadata identified the actual answer model as openai/gpt-6-luna. One live stream produced its first text at 1,570 ms and completed at 2,126 ms with 139 deltas; this is a single observed sample, not a new latency benchmark.",
    reference: "CHAT_EVALUATION_PAGE.md · f0715d6 · luna-production-verification.json" },
];

export default function ChatEvaluationPage() {
  return (
    <article className={styles.report} lang="en">
      <header className={styles.header}>
        <Link className={styles.back} href="/">← Back to portfolio</Link>
        <p className={styles.kicker}>Technical evaluation · 8 December 2026</p>
        <h1>How this chat was evaluated</h1>
        <p className={styles.lead}>A record of what was tested, what actually happened, and what remains uncertain. The goal is a concise, grounded conversation about this portfolio—not a general-purpose assistant.</p>
      </header>
      <nav className={styles.contents} aria-label="On this page"><span>On this page</span><ol>{navigation.map(([id, title]) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ol></nav>
      <section id="configuration" className={styles.section} aria-labelledby="configuration-heading">
        <div className={styles.sectionTitle}><span>01</span><h2 id="configuration-heading">Current configuration</h2></div>
        <dl className={styles.configuration}>
          <div><dt>Answer model</dt><dd>GPT-6 Luna<code>openai/gpt-6-luna</code></dd></div>
          <div><dt>Relevance decision</dt><dd>Jev 1.13<code>typesafe/jev-1.13 · threshold ≥ 0.8</code></dd></div>
          <div><dt>Evidence</dt><dd>Current public portfolio<code>Explicit field projection + context revision</code></dd></div>
          <div><dt>Delivery</dt><dd>Streaming with validated completion<code>max_tokens: 1200 · latency-prioritized routing</code></dd></div>
        </dl>
        <p>GPT-6 Luna is the configured answer model, selected following the comparison below. Earlier production checks used Kimi unless explicitly labelled otherwise. Historical results remain attached to the configuration that produced them.</p>
        <p className={styles.note}>No alternate answer-model fallback is used. A failed relevance check or an interrupted generation does not silently switch models.</p>
      </section>
      <section id="safeguards" className={styles.section} aria-labelledby="safeguards-heading">
        <div className={styles.sectionTitle}><span>02</span><h2 id="safeguards-heading">Evidence and relevance safeguards</h2></div>
        <div className={styles.twoColumns}>
          <div><h3>Public evidence, deliberately selected</h3><p>The context mirrors the text displayed on Home, Research, Papers and CV. Publication selection is shared with those pages and includes only published records. Hidden authoring fields, abstracts, media metadata and undisplayed records are excluded. A linked paper is a reference, not an ingested document.</p><p>A content revision invalidates stale conversation evidence. Only matching-revision user and assistant text is retained; conversation history can resolve a reference but cannot establish a new portfolio fact. Answer links are checked against the same public evidence.</p></div>
          <div><h3>A gate before answer generation</h3><p>Jev considers the question, current evidence and recent conversation. Brief social exchanges are allowed; unrelated substantive requests remain out of scope even when combined with a greeting. Rejection returns a fixed response without calling the answer model. Decision errors return a distinct retry notice and fail closed.</p><p>The current message is limited to 4,000 characters, with at most 12 history messages and 16,000 history characters. The relevance timeout is 12 seconds; the generation timeout is 40 seconds. These controls reduce risk, but do not prove that every future input will be classified correctly.</p></div>
        </div>
      </section>
      <section id="verification" className={styles.section} aria-labelledby="verification-heading">
        <div className={styles.sectionTitle}><span>03</span><h2 id="verification-heading">Verification ledger</h2></div>
        <p>Test counts are historical snapshots at the named revisions. Automated contracts and mocked browser checks establish specific behavior; live checks establish only the observed responses.</p>
        <ol className={styles.ledger}>{ledger.map(entry => <li key={entry.title}><div className={styles.ledgerDate}>{entry.date}<span>{entry.kind}</span></div><div><h3>{entry.title}</h3><p>{entry.details}</p><p className={styles.source}>{entry.reference}</p></div></li>)}</ol>
      </section>
      <section id="streaming" className={styles.section} aria-labelledby="streaming-heading">
        <div className={styles.sectionTitle}><span>04</span><h2 id="streaming-heading">Streaming behavior</h2></div>
        <p>The browser displays incremental plain-text drafts with no active links or HTML. Only the final, link-validated response is rendered as Markdown and saved to conversation history. A shared request owner prevents duplicate desktop/mobile sends; reset and unmount cancel the active reader.</p>
        <dl className={styles.observation}><div><dt>First text, live stream sample</dt><dd>8,850 ms</dd></div><div><dt>Completed response</dt><dd>9,914 ms</dd></div><div><dt>Incremental chunks</dt><dd>59 deltas</dd></div></dl>
        <p>Tests cover fragmented UTF-8, SSE comments, CRLF, usage-only frames, timeouts and disconnects. Both a normal finish marker and a terminal completion marker are required. Incomplete drafts are discarded; raw reasoning and provider error details are not forwarded. Limits are 64,000 answer characters and 262,144 characters per SSE frame.</p>
        <p className={styles.note}>The timings above are one historical Kimi request, not a current Luna benchmark or a service guarantee. Streaming exposes an answer earlier; it does not remove the wait for Jev or the model’s first output.</p>
      </section>
      <section id="cache" className={styles.section} aria-labelledby="cache-heading">
        <div className={styles.sectionTitle}><span>05</span><h2 id="cache-heading">Cache reuse did not always make replies faster</h2></div>
        <p>Three configurations were tested with the same two public questions, three repetitions each, alternating sequentially. All used Kimi Pro Latest, the same public-context revision, streaming and the same generation settings. The actual model in every sample was Kimi K3.1 Pro.</p>
        <div className={styles.desktopTable}>
          <table><caption>Live cache experiment · six requests per configuration</caption><thead><tr><th scope="col">Configuration</th><th scope="col">First text median</th><th scope="col">Done median</th><th scope="col">Cached input share</th><th scope="col">Observed providers</th></tr></thead><tbody>{cachePhases.map(phase => <tr key={phase.commit}><th scope="row">{phase.title}<small>{phase.commit} · {phase.success} completed</small></th><td>{ms(phase.first)}</td><td>{ms(phase.done)}</td><td>{phase.cached}</td><td>{phase.providers}</td></tr>)}</tbody></table>
        </div>
        <div className={styles.mobileCards}>{cachePhases.map(phase => <article className={styles.resultCard} key={phase.commit}><h3>{phase.title}</h3><p className={styles.cardMeta}>{phase.commit} · {phase.success} completed</p><p>{phase.description}</p><dl><div><dt>First text median</dt><dd>{ms(phase.first)}</dd></div><div><dt>Done median</dt><dd>{ms(phase.done)}</dd></div><div><dt>Cached input share</dt><dd>{phase.cached}</dd></div><div><dt>Providers</dt><dd>{phase.providers}</dd></div></dl></article>)}</div>
        <div className={styles.finding}><h3>The unfavorable result is part of the record</h3><p>Stable-prefix ordering and session affinity raised cached input share from 0.58% to 66.33%, but the first-text median rose from 5,617.5 ms to 10,137.5 ms. All six requests in that phase used Relace. Cache hits did not translate into faster answers.</p><p>Adding latency-prioritized routing lowered the median to 4,146 ms in the next six requests, all served by Modal. However, the first two requests still took 8,158 ms and 9,414 ms to produce text. The worst observed delay increased from 8,219 ms in the baseline to 9,414 ms in the final phase.</p></div>
        <p>Cached input share is the sum of reported cached tokens divided by the sum of prompt tokens, not the percentage of requests with a hit. No cache was forcibly cleared, so a first request is not necessarily cold. Prompt order, session affinity and routing changed across phases; this is an observational comparison, not an isolated causal test of caching.</p>
        <p className={styles.note}>The full public context is still sent on every request. Cache reuse does not replace current evidence or eliminate reasoning and output generation. A separate, longer live explanation took 13,360 ms to first text and 15,120 ms to finish; it was not pooled into the fixed-question comparison.</p>
        <p className={styles.source}>Source: docs/measurements/chat-cache-baseline.json · chat-cache-optimized.json · chat-cache-optimized-latency.json</p>
      </section>
      <section id="models" className={styles.section} aria-labelledby="models-heading">
        <div className={styles.sectionTitle}><span>06</span><h2 id="models-heading">Six-model comparison</h2></div>
        <p>Each model received three greetings and three one-sentence research questions for latency measurement. Four additional checks covered a contextual date follow-up, an unlisted work, an unsupported personal-contribution claim and an unrelated request. The last check exercised the shared Jev gate and was excluded from model-quality scoring.</p>
        <p>All 60 requests completed without transport errors: 54 generated responses and six fixed Jev refusals. Total reported generation cost was <strong>{usd(modelSummary.all_generation_cost_usd)}</strong>, excluding Jev. The table uses only the six latency samples per model for time and mean cost.</p>
        <div className={styles.desktopTable}>
          <table className={styles.modelTable}><caption>Observed on 8 December 2026 · latency in milliseconds · cost in USD</caption><thead><tr><th scope="col">Model</th><th scope="col">First text median<small>Observed range</small></th><th scope="col">Done median</th><th scope="col">Mean cost</th><th scope="col">Blind review</th><th scope="col">Provider</th></tr></thead><tbody>{modelSummary.models.map(row => {
            const review = qualityReview.models.find(item => item.model === row.model);
            return <tr key={row.model} className={row.model === "openai/gpt-6-luna" ? styles.selectedRow : undefined}><th scope="row">{modelNames[row.model]}{row.model === "openai/gpt-6-luna" && <span className={styles.selectedLabel}>Selected</span>}<small>{row.latency_success}/{row.latency_total} latency requests</small></th><td>{numbers.format(row.first_text_median_ms)}<small>{row.first_text_range_ms.map(value => numbers.format(value)).join("–")}</small></td><td>{numbers.format(row.done_median_ms)}</td><td>{usd(row.mean_generation_cost_usd)}</td><td>{review ? `${review.total}/10` : "Not assessed"}<small>{review?.adoption_blocker ? "Adoption blocker" : "No blocker observed"}</small></td><td>{row.providers.join(", ")}</td></tr>;
          })}</tbody></table>
        </div>
        <div className={styles.mobileCards}>{modelSummary.models.map(row => {
          const review = qualityReview.models.find(item => item.model === row.model);
          return <article className={`${styles.resultCard} ${row.model === "openai/gpt-6-luna" ? styles.selectedCard : ""}`} key={row.model}><h3>{modelNames[row.model]}</h3>{row.model === "openai/gpt-6-luna" && <span className={styles.selectedLabel}>Selected for this release</span>}<p className={styles.cardMeta}>{row.latency_success}/{row.latency_total} latency requests completed</p><dl><div><dt>First text median</dt><dd>{ms(row.first_text_median_ms)}</dd></div><div><dt>First text range</dt><dd>{row.first_text_range_ms.map(value => ms(value)).join(" – ")}</dd></div><div><dt>Done median</dt><dd>{ms(row.done_median_ms)}</dd></div><div><dt>Mean generation cost</dt><dd>{usd(row.mean_generation_cost_usd)}</dd></div><div><dt>Blind review</dt><dd>{review ? `${review.total}/10` : "Not assessed"}</dd></div><div><dt>Provider</dt><dd>{row.providers.join(", ")}</dd></div></dl><p>{reviewNotes[row.model]}</p></article>;
        })}</div>
        <p className={styles.note}>Cost is the provider-reported generation charge, including input, output, cache and reasoning. It is rounded to six decimal places here. Jev charges are additional. Catalog minimum prices and actual latency-selected route prices are not interchangeable.</p>
        <h3 className={styles.subheading}>What the blind review found</h3>
        <p>An independent agent reviewed anonymized answers without seeing model names, timing or cost. The rubric was fixed before review; a primary agent then checked the reported errors against the answers. This was <strong>not a human participant study</strong>. Each of five axes received 0–2 points: Korean naturalness and brevity, research fidelity, follow-up month, grounding for unlisted works, and individual-contribution attribution.</p>
        <ul className={styles.reviewList}>{modelSummary.models.map(row => {
          const review = qualityReview.models.find(item => item.model === row.model);
          return <li key={row.model}><div><strong>{modelNames[row.model]}</strong><span>{review?.scores.join(" · ")} · {review?.total}/10</span></div><p>{reviewNotes[row.model]}</p></li>;
        })}</ul>
        <p>Every model avoided inventing details about an unlisted work and avoided treating coauthorship as evidence of sole design or implementation. Name, publication-status and technical-scope errors were treated as adoption blockers regardless of the aggregate score. Luna’s broad shorthand in one answer still warrants testing with longer technical explanations.</p>
        <div className={styles.finding}><h3>Why Luna was selected</h3><p>Luna matched MiniMax’s 10/10 score on this narrow task, with a lower observed first-text median and mean generation cost. Compared with Kimi in this experiment, its first-text median was about 83.7% lower and mean generation cost about 97.2% lower. This does not establish equal general reasoning, coding or research capability.</p></div>
        <p className={styles.source}>Sources: docs/measurements/model-comparison-summary.json · model-comparison-quality.json · model-comparison-results.json</p>
      </section>
      <section id="limits" className={styles.section} aria-labelledby="limits-heading">
        <div className={styles.sectionTitle}><span>07</span><h2 id="limits-heading">Methods, limits and remaining questions</h2></div>
        <div className={styles.twoColumns}>
          <div><h3>How to read the measurements</h3><ul><li>Client first-text latency starts when the HTTP request begins and ends at the first nonempty answer delta. It includes Jev and network time; response headers are not answer text.</li><li>Server generation timing begins after relevance classification. Missing provider metrics remain unknown, not zero.</li><li>Model order rotated between rounds. Public context, date, maximum output setting and routing policy were shared; default reasoning effort was not normalized across models.</li><li>Success counts accompany medians. The model comparison had no transport failures, but that does not imply a zero production failure rate.</li></ul></div>
          <div><h3>What is not established</h3><ul><li>Six latency samples per model cannot establish long-term p95 latency, reliability or an SLA.</li><li>The Korean quality set is small. Longer dialogue, complex technical explanations, fresh portfolio edits and broader adversarial input require further observation.</li><li>Cache state, provider load and routing were not held constant. Kimi used Particle AI in the model comparison and Modal in the final cache phase.</li><li>Costs depend on question length, reasoning, cache reuse and provider selection. These observations are not a fixed price or a future performance guarantee.</li></ul></div>
        </div>
        <h3 className={styles.subheading}>Audit trail and data handling</h3>
        <p>The versioned records are <code>docs/CHAT_CONTEXT.md</code>, <code>CHAT_RELEVANCE.md</code>, <code>CHAT_STREAMING.md</code>, <code>CHAT_CACHE_VERIFICATION.md</code> and <code>CHAT_MODEL_COMPARISON.md</code>. Numeric JSON records under <code>docs/measurements/</code> back the comparison tables. Historical test counts are preserved rather than relabelled as current verification.</p>
        <p>Published measurement artifacts contain numeric metadata and answer hashes, not raw answers or credentials. Temporary experiment access was removed after measurement. Public evidence and visitor messages still go to the configured external providers; these application safeguards do not change those providers’ data policies.</p>
        <p className={styles.references}>Protocol references: <a href="https://openrouter.ai/docs/api_reference/streaming">streaming</a>, <a href="https://openrouter.ai/docs/guides/best-practices/prompt-caching">prompt caching</a>, and <a href="https://openrouter.ai/docs/guides/routing/provider-selection">provider selection</a>.</p>
      </section>
      <footer className={styles.footer}><p>This report describes bounded tests and observed samples, not a guarantee of every future answer.</p><Link href="/">Return to portfolio →</Link></footer>
    </article>
  );
}
