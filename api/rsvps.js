// GET /api/rsvps — returns public list (no emails)
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method not allowed' });
  }
  const gistId = process.env.GIST_ID;
  const token = process.env.GH_TOKEN;
  if (!gistId || !token) {
    return res.status(500).json({ error: 'server misconfigured' });
  }
  try {
    const r = await fetch(`https://api.github.com/gists/${gistId}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'indie-building-breakfast',
      },
      cache: 'no-store',
    });
    if (!r.ok) {
      const t = await r.text();
      return res.status(502).json({ error: 'gist fetch failed', detail: t.slice(0,200) });
    }
    const j = await r.json();
    const file = j.files['rsvps.json'] || j.files['rsvps-initial.json'] || Object.values(j.files)[0];
    let data = { rsvps: [] };
    try { data = JSON.parse(file.content); } catch(_) {}
    const sanitized = (data.rsvps || []).map(({ name, building, ts }) => ({ name, building, ts }));
    return res.status(200).json({ rsvps: sanitized });
  } catch (e) {
    return res.status(500).json({ error: 'unhandled', detail: String(e) });
  }
}
