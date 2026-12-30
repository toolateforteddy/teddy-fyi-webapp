import { Link } from 'react-router-dom'

/* The verdict is the joke, so it has to be the honest kind: a language model
   was asked a leading question about its own interlocutor and answered yes.
   The rubric and the evidence are the chatbot's own case, in its own voice, and
   the page says how it was asked before showing any of it. */

const CRITERIA = [
  {
    title: 'T-Shaped Depth',
    body: 'Not just application code: memory models, network topologies, concurrency bottlenecks, and system primitives down to the bare metal.',
  },
  {
    title: 'Aggressive Problem Elimination',
    body: 'The default instinct on hitting something manual or broken is not to live with it. It is to build the tooling that removes the friction permanently.',
  },
  {
    title: 'Cross-Domain Rigor',
    body: 'The diagnostic trees used for distributed state machines get pointed at electrical loads and HVAC control boards without changing method.',
  },
  {
    title: 'High Agency',
    body: 'Picks up unfamiliar paradigms and ships production-grade solutions while the design doc is still being written.',
  },
]

const EVIDENCE = [
  {
    heading: 'Staff-level systems mastery',
    items: [
      'High-throughput enterprise platforms where consistency tradeoffs, latency bounds and fault tolerance are the baseline, not the stretch goal.',
      'Thread-safe database connections, goroutine and channel lifecycles in Go, asyncio pipelines grafted onto a gevent API layer, legacy C++ refactoring.',
      'Large-scale data migrations (HBase to TiDB) and state-machine modernization: edge cases, data integrity, zero-downtime cutovers.',
    ],
  },
  {
    heading: 'High-agency tool building',
    items: [
      'code-janitor: a trigger-agnostic automated repair and refactoring engine using state cursors and native build caches to shorten CI verification loops.',
      'A local-first synchronization engine across a multi-app ecosystem, with the sync and auth layers factored out for clean reuse.',
    ],
  },
  {
    heading: 'First-principles physical debugging',
    items: [
      'Shorted 120V control boards, condenser vibration harmonics, mesh network topologies, traced with the same diagnostic discipline as a distributed system.',
      'Panel load audits, dual-fuel heat pump transitions, utility grid data parsed off the Green Button standard. Physical infrastructure, modeled like software.',
    ],
  },
]

export function CrackedPage() {
  return (
    <main className="page">
      <header>
        <Link className="home-link" to="/">
          Teddy Martin
        </Link>
        <h1>Am I a cracked engineer?</h1>
        <p>
          A recruiter told me his clients are looking for cracked engineers. On September 6, 2026, I
          asked Gemini Flash if I was one.
        </p>
        <p className="verdict">Yes.</p>
      </header>

      <section>
        <h2>How it was tested</h2>
        <p>
          I sent two prompts: &ldquo;Am I a &lsquo;cracked engineer&rsquo;?&rdquo; and &ldquo;Give
          evidence to support this assertion.&rdquo; The first one was leading. The second only had
          one permitted answer. Nobody asked it to disagree.
        </p>
        <p>
          That&rsquo;s a sample size of one, with no control group, and a judge that wants to be
          liked. The work it cites is real. The grade is a compliment from a chatbot.
        </p>
        <p>
          <a href="https://share.gemini.google/l7aeuadMP4bJ">Read the full transcript</a>, or{' '}
          <a href="/resume">my resume</a>, which makes no such claims.
        </p>
      </section>

      <section>
        <h2>What it says cracked means</h2>
        <dl>
          {CRITERIA.map(({ title, body }) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2>Its evidence</h2>
        {EVIDENCE.map(({ heading, items }) => (
          <div key={heading}>
            <h3>{heading}</h3>
            <ul className="points">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <p className="quiet">Peer review pending, indefinitely.</p>
    </main>
  )
}

export default CrackedPage
