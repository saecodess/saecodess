import { readFile, writeFile, mkdir } from 'node:fs/promises';
const dir = new URL('./', import.meta.url);
const { username } = JSON.parse(await readFile(new URL('config.json', dir)));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('No GITHUB_TOKEN set, skipping fetch.'); process.exit(0); }
const query = `query($u:String!){user(login:$u){
 pullRequests{totalCount} issues{totalCount}
 repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){totalCount nodes{stargazerCount languages(first:10){edges{size node{name color}}}}}
 contributionsCollection{totalCommitContributions contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;
const res = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `bearer ${token}` }, body: JSON.stringify({ query, variables: { u: username } }) });
const body = await res.json();
if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors ?? body));
const u = body.data.user, c = u.contributionsCollection, langs = {};
for (const r of u.repositories.nodes) for (const e of r.languages.edges) {
  langs[e.node.name] ??= { name: e.node.name, size: 0 };
  langs[e.node.name].size += e.size;
}
await mkdir(new URL('data/', dir), { recursive: true });
await writeFile(new URL('data/github.json', dir), JSON.stringify({
  commits: c.totalCommitContributions, prs: u.pullRequests.totalCount, issues: u.issues.totalCount,
  stars: u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0), repos: u.repositories.totalCount,
  total: c.contributionCalendar.totalContributions,
  days: c.contributionCalendar.weeks.flatMap(w => w.contributionDays).map(d => [d.date, d.contributionCount]),
  languages: Object.values(langs).sort((a, b) => b.size - a.size)
}));
console.log('Saved profile/data/github.json');
