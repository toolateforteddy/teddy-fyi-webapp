import { Link } from 'react-router-dom'

export function LandingPage() {
  return (
    <main className="home">
      <img
        className="home-photo"
        src="/images/teddy.jpg"
        width={960}
        height={960}
        alt="Teddy in a red hat, lying on a rock above a spruce forest and grinning at the sky"
      />

      <div className="home-words">
        <div className="intro">
          <h1>Teddy Martin</h1>
          <p>
            I&rsquo;m a staff distributed systems engineer at <a href="https://syllo.ai">Syllo</a>. From
            2019 to 2026 I was at Pinterest, first building tools for the trust and safety teams,
            then leading work on the API. Before that I was at Brigade, Flux Factory and OSIsoft.
          </p>
          <p>
            I like finding the part of a system that everything depends on and nobody looks after,
            and fixing it.
          </p>
        </div>

        <section className="projects">
          <h2>What I&rsquo;m making now</h2>
          <p>
            <a href="https://scribbleroute.com">ScribbleBox</a>, an Android app full of games for kids who
            can&rsquo;t read yet.
          </p>
          <p>
            <a href="https://echobound.teddy.fyi">EchoBound</a>, a deck-building roguelike where you design
            the AI that plays your deck against everyone else. Draft for ranked play, or bring a
            constructed deck and fight your friends.
          </p>
          {/* Plain anchors: each of these is a separate origin, not a route here. */}
          <p>
            <a href="https://scribbleroute.com/factory/">Oreline</a>, a factory-building game. Lay the
            belts, feed the machines, and play it right in your browser.
          </p>
          <p>
            A <a href="https://grocery.teddy.fyi">grocery list</a> the whole house can add to.
          </p>
        </section>

        <nav className="elsewhere" aria-label="More about Teddy">
          {/* nginx answers /resume, so it has to leave the SPA. */}
          <a href="/resume">Resume</a>
          <a href="https://github.com/toolateforteddy">GitHub</a>
          <a href="https://www.linkedin.com/in/teddydmartin/">LinkedIn</a>
          <Link to="/articles">Articles I like</Link>
        </nav>

        {/* Says the question and not the answer: the joke only works if you have to go look. */}
        <p className="quiet">
          A recruiter asked if I&rsquo;m a cracked engineer. <Link to="/cracked">I asked a chatbot.</Link>
        </p>
      </div>
    </main>
  )
}

export default LandingPage
