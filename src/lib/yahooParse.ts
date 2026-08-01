/**
 * Yahoo's Fantasy Sports API returns collections as objects keyed "0", "1",
 * ..., "count" (instead of arrays), and metadata as arrays of small objects
 * that need merging. These helpers normalize both shapes so the rest of the
 * app can work with plain arrays/objects. Field coverage here is based on
 * Yahoo's public docs, not a live league — expect to adjust field paths
 * after testing against a real account.
 */

function collectionToArray(obj: any): any[] {
  if (!obj || typeof obj !== 'object') return [];
  return Object.keys(obj)
    .filter((key) => key !== 'count' && !Number.isNaN(Number(key)))
    .sort((a, b) => Number(a) - Number(b))
    .map((key) => obj[key]);
}

function flatten(value: any): Record<string, any> {
  if (!Array.isArray(value)) return value && typeof value === 'object' ? value : {};
  return value.reduce((acc: Record<string, any>, item) => {
    if (Array.isArray(item)) return { ...acc, ...flatten(item) };
    if (item && typeof item === 'object') return { ...acc, ...item };
    return acc;
  }, {});
}

export interface YahooLeague {
  leagueKey: string;
  leagueId: string;
  name: string;
  numTeams: number;
  season: string;
}

export function parseLeagues(json: any): YahooLeague[] {
  const leagues: YahooLeague[] = [];
  const users = collectionToArray(json?.fantasy_content?.users);

  for (const userEntry of users) {
    const userParts = userEntry?.user;
    if (!Array.isArray(userParts)) continue;

    for (const part of userParts) {
      const games = collectionToArray(part?.games);
      for (const gameEntry of games) {
        const gameParts = gameEntry?.game;
        if (!Array.isArray(gameParts)) continue;

        for (const gamePart of gameParts) {
          const leagueEntries = collectionToArray(gamePart?.leagues);
          for (const leagueEntry of leagueEntries) {
            const flat = flatten(leagueEntry?.league);
            if (!flat.league_key) continue;
            leagues.push({
              leagueKey: flat.league_key,
              leagueId: flat.league_id,
              name: flat.name,
              numTeams: Number(flat.num_teams ?? 0),
              season: flat.season,
            });
          }
        }
      }
    }
  }

  return leagues;
}

export interface YahooStanding {
  rank: number;
  teamName: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
}

export function parseStandings(json: any): YahooStanding[] {
  const leagueParts = json?.fantasy_content?.league;
  if (!Array.isArray(leagueParts)) return [];

  const standingsPart = leagueParts.find((part: any) => part?.standings);
  const standingsBlock = Array.isArray(standingsPart?.standings)
    ? standingsPart.standings[0]
    : standingsPart?.standings;

  const teamEntries = collectionToArray(standingsBlock?.teams);
  const standings: YahooStanding[] = [];

  for (const teamEntry of teamEntries) {
    const teamParts = teamEntry?.team;
    if (!Array.isArray(teamParts)) continue;

    const flat = flatten(teamParts[0]);
    const teamStandings = teamParts.find((part: any) => part?.team_standings)?.team_standings;

    standings.push({
      rank: Number(teamStandings?.rank ?? 0),
      teamName: flat.name ?? 'Unknown team',
      wins: Number(teamStandings?.outcome_totals?.wins ?? 0),
      losses: Number(teamStandings?.outcome_totals?.losses ?? 0),
      ties: Number(teamStandings?.outcome_totals?.ties ?? 0),
      pointsFor: Number(teamStandings?.points_for ?? 0),
    });
  }

  return standings.sort((a, b) => a.rank - b.rank);
}
