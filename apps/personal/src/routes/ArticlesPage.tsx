import { Link } from 'react-router-dom'

const ARTICLES = [
  {
    title: 'Why an Open Salary Policy Always Beats Secrecy',
    by: 'Dane Atkinson, TechCrunch, 2015',
    about: 'A CEO who let everyone at the company see what everyone else made.',
    url: 'https://techcrunch.com/2015/03/21/why-an-open-salary-policy-always-beats-secrecy/',
    pdf: '/pdf/OpenSalary.pdf',
  },
  {
    title: 'The Wetware Crisis: The Dead Sea Effect',
    by: 'Bruce F. Webster, 2008',
    about: 'The best engineers are the likeliest to leave, so a company can end up keeping the rest.',
    url: 'http://brucefwebster.com/2008/04/11/the-wetware-crisis-the-dead-sea-effect/',
    pdf: '/pdf/DeadSeaEffect.pdf',
  },
  {
    title: 'How Developers Stop Learning: Rise of the Expert Beginner',
    by: 'Erik Dietrich, DaedTech, 2012',
    about: 'Picks up where the Dead Sea Effect stops, and asks how a whole software group goes bad.',
    url: 'http://www.daedtech.com/how-developers-stop-learning-rise-of-the-expert-beginner/',
    pdf: '/pdf/RiseOfTheExpertBeginner.pdf',
  },
  {
    title: 'The Beggar CEO and Sucker Culture',
    by: 'Erik Dietrich, DaedTech, 2015',
    about: 'A CEO writes to an advice column because the parking lot is empty by 6:15.',
    url: 'http://www.daedtech.com/the-beggar-ceo-and-sucker-culture/',
    pdf: '/pdf/BeggarCEO.pdf',
  },
  {
    title: 'The Puzzle of Motivation',
    by: 'Dan Pink, TED talk',
    about: 'Why bonuses can make people worse at work that takes thinking.',
    url: 'https://www.ted.com/talks/dan_pink_on_motivation',
  },
]

export function ArticlesPage() {
  return (
    <main className="page">
      <header>
        <Link className="home-link" to="/">
          Teddy Martin
        </Link>
        <h1>Articles I like</h1>
      </header>

      <ul className="entries">
        {ARTICLES.map(({ title, by, about, url, pdf }) => (
          <li key={url}>
            <h2>
              <a href={url}>{title}</a>
            </h2>
            <p className="quiet">
              {by}
              {pdf && (
                <>
                  {' '}
                  (
                  <a href={pdf} aria-label={`Saved PDF of ${title}`}>
                    saved PDF
                  </a>
                  )
                </>
              )}
            </p>
            <p>{about}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}

export default ArticlesPage
