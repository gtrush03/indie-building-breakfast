// POST /api/rsvp — body { name, email, building }
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method not allowed' });
  }
  const gistId = process.env.GIST_ID;
  const token = process.env.GH_TOKEN;
  if (!gistId || !token) {
    return res.status(500).json({ error: 'server misconfigured' });
  }
  try {
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch(_) { body = {}; } }
    const name = String(body?.name || '').trim().slice(0, 80);
    const email = String(body?.email || '').trim().slice(0, 160);
    const building = String(body?.building || '').trim().slice(0, 800);
    if (!name || !email || !building) {
      return res.status(400).json({ error: 'all three fields required' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'invalid email' });
    }
    // fetch current
    const get = await fetch(`https://api.github.com/gists/${gistId}`, {
      headers: { 'Authorization':`Bearer ${token}`, 'Accept':'application/vnd.github+json', 'User-Agent':'ibb' },
      cache: 'no-store',
    });
    if (!get.ok) return res.status(502).json({ error: 'gist read failed' });
    const j = await get.json();
    const fileName = j.files['rsvps.json'] ? 'rsvps.json' : (j.files['rsvps-initial.json'] ? 'rsvps-initial.json' : Object.keys(j.files)[0]);
    let data = { rsvps: [] };
    try { data = JSON.parse(j.files[fileName].content); } catch(_) {}
    if (!Array.isArray(data.rsvps)) data.rsvps = [];

    // de-dupe by email (case insensitive)
    const lcEmail = email.toLowerCase();
    data.rsvps = data.rsvps.filter(r => (r.email||'').toLowerCase() !== lcEmail);
    data.rsvps.push({ name, email, building, ts: new Date().toISOString() });

    // patch gist (write to rsvps.json canonical)
    const files = {};
    files['rsvps.json'] = { content: JSON.stringify(data, null, 2) };
    if (fileName !== 'rsvps.json') files[fileName] = null; // remove old
    const patch = await fetch(`https://api.github.com/gists/${gistId}`, {
      method: 'PATCH',
      headers: { 'Authorization':`Bearer ${token}`, 'Accept':'application/vnd.github+json', 'Content-Type':'application/json', 'User-Agent':'ibb' },
      body: JSON.stringify({ files }),
    });
    if (!patch.ok) {
      const t = await patch.text();
      return res.status(502).json({ error: 'gist write failed', detail: t.slice(0,200) });
    }
    return res.status(200).json({ ok: true, count: data.rsvps.length });
  } catch (e) {
    return res.status(500).json({ error: 'unhandled', detail: String(e) });
  }
}
