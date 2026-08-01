import { useEffect, useState } from 'react';
import { client } from '../lib/amplifyClient';
import { getYahooAuthorizeUrl } from '../lib/yahooAuth';
import { parseLeagues, parseStandings, type YahooLeague, type YahooStanding } from '../lib/yahooParse';

type Status = 'loading' | 'not-connected' | 'ready' | 'error';

export default function Dashboard() {
  const [status, setStatus] = useState<Status>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [leagues, setLeagues] = useState<YahooLeague[]>([]);
  const [selectedLeagueKey, setSelectedLeagueKey] = useState<string | null>(null);
  const [standings, setStandings] = useState<YahooStanding[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function loadLeagues() {
      setStatus('loading');
      try {
        const { data, errors } = await client.queries.yahooRequest({
          path: '/users;use_login=1/games;game_keys=nfl/leagues',
        });

        if (cancelled) return;

        if (errors?.length) {
          const message = errors.map((e) => e.message).join(', ');
          if (message.includes('No Yahoo account connected')) {
            setStatus('not-connected');
          } else {
            setErrorMessage(message);
            setStatus('error');
          }
          return;
        }

        const parsed = parseLeagues(data);
        setLeagues(parsed);
        setSelectedLeagueKey(parsed[0]?.leagueKey ?? null);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(err instanceof Error ? err.message : String(err));
        setStatus('error');
      }
    }

    loadLeagues();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedLeagueKey) return;
    let cancelled = false;

    client.queries
      .yahooRequest({ path: `/league/${selectedLeagueKey}/standings` })
      .then(({ data, errors }) => {
        if (cancelled) return;
        if (errors?.length) {
          setErrorMessage(errors.map((e) => e.message).join(', '));
          return;
        }
        setStandings(parseStandings(data));
      })
      .catch((err) => {
        if (!cancelled) setErrorMessage(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLeagueKey]);

  if (status === 'loading') {
    return (
      <section className="section-card">
        <h2>Loading your leagues…</h2>
      </section>
    );
  }

  if (status === 'not-connected') {
    return (
      <section className="hero-section">
        <div>
          <h2>Connect your Yahoo Fantasy account</h2>
          <p>Link your Yahoo account to pull in your leagues, standings, and rosters.</p>
          <button type="button" onClick={() => (window.location.href = getYahooAuthorizeUrl())}>
            Connect Yahoo Account
          </button>
        </div>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section className="section-card">
        <h2>Something went wrong</h2>
        <p className="error-text">{errorMessage}</p>
      </section>
    );
  }

  return (
    <>
      <section className="section-card">
        <h2>Your Leagues</h2>
        {leagues.length === 0 ? (
          <p>No NFL fantasy leagues found on this Yahoo account.</p>
        ) : (
          <div className="league-tabs">
            {leagues.map((league) => (
              <button
                type="button"
                key={league.leagueKey}
                className={league.leagueKey === selectedLeagueKey ? 'league-tab active' : 'league-tab'}
                onClick={() => setSelectedLeagueKey(league.leagueKey)}
              >
                {league.name} ({league.season})
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="section-card">
        <h2>Standings</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Team</th>
                <th>Record</th>
                <th>Points For</th>
              </tr>
            </thead>
            <tbody>
              {standings.length === 0 ? (
                <tr>
                  <td colSpan={4}>No standings data yet.</td>
                </tr>
              ) : (
                standings.map((team) => (
                  <tr key={team.teamName}>
                    <td>{team.rank}</td>
                    <td>{team.teamName}</td>
                    <td>
                      {team.wins}-{team.losses}
                      {team.ties ? `-${team.ties}` : ''}
                    </td>
                    <td>{team.pointsFor.toFixed(1)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
