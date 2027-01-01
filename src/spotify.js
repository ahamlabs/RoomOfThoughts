// Optional: Spotify through its official Web Playback SDK. Works only where the page is served from your own machine
// (http://127.0.0.1), with your own client ID and a Premium account. Nothing here is loaded until you connect.
const SCOPE = 'streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state', KEY = 'typewriter.spotify', here = () => location.origin + '/';
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const canSpotify = () => location.hostname === '127.0.0.1' && location.protocol === 'http:';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { } };

export class Spotify {
  constructor(app) { this.app = app; this.s = read(); }
  get linked() { return !!this.s.refresh; }
  async connect(id) { const v = b64(crypto.getRandomValues(new Uint8Array(48))), state = b64(crypto.getRandomValues(new Uint8Array(12))); this.s = { id: id.trim(), verifier: v, state }; write(this.s); const c = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))); await this.app.saveNow(); location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: this.s.id, response_type: 'code', redirect_uri: here(), scope: SCOPE, code_challenge_method: 'S256', code_challenge: c, state }); }
  async returning() { const q = new URLSearchParams(location.search), code = q.get('code'); if (!code && !q.get('error')) return; history.replaceState(null, '', location.pathname); if (!code || q.get('state') !== this.s.state) return this.app.hint('Spotify was not connected.'); await this.grant({ grant_type: 'authorization_code', code, redirect_uri: here(), code_verifier: this.s.verifier }); this.app.hint(this.linked ? 'Spotify is connected. Open the radio to play it.' : 'Spotify did not accept the connection.', 8); }
  async grant(body) { const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: this.s.id, ...body }) }); if (!r.ok) { if (r.status === 400) this.forget(); return null; } const t = await r.json(); this.s = { id: this.s.id, token: t.access_token, refresh: t.refresh_token || this.s.refresh, until: Date.now() + (t.expires_in - 60) * 1000, uri: this.s.uri }; write(this.s); return this.s.token; }
  async token() { return this.s.until > Date.now() ? this.s.token : this.linked ? this.grant({ grant_type: 'refresh_token', refresh_token: this.s.refresh }) : null; }
  forget() { this.p?.disconnect(); this.p = this.dev = null; this.s = { id: this.s.id }; write(this.s); }
  async player() {
    if (this.dev) return this.dev; if (!window.Spotify) await new Promise((ok, no) => { window.onSpotifyWebPlaybackSDKReady = ok; const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; s.onerror = () => no(new Error('The Spotify player could not be loaded.')); document.head.append(s); });
    return new Promise((ok, no) => { const p = this.p = new window.Spotify.Player({ name: 'Room of Thoughts radio', getOAuthToken: async f => f(await this.token()), volume: this.app.set.musicVol }); p.addListener('ready', e => ok(this.dev = e.device_id)); p.addListener('account_error', () => no(new Error('Spotify playback needs a Premium account.'))); for (const e of ['initialization_error', 'authentication_error']) p.addListener(e, x => no(new Error('Spotify: ' + x.message))); p.addListener('player_state_changed', s => { this.track = s?.track_window?.current_track; this.paused = s?.paused; this.app.musicChanged?.(); }); p.connect(); setTimeout(() => no(new Error('Spotify did not answer.')), 15000); });
  }
  async play(link) {
    const m = (link || '').match(/(track|album|playlist|artist)[/:]([A-Za-z0-9]+)/); if (link && !m) throw new Error('Paste a Spotify link to a track, album or playlist.'); if (m) { this.s.uri = `spotify:${m[1]}:${m[2]}`; write(this.s); } const dev = await this.player(); await this.p.activateElement?.(); const u = this.s.uri, body = u ? (u.includes(':track:') ? { uris: [u] } : { context_uri: u }) : undefined;
    const r = await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${dev}`, { method: 'PUT', headers: { Authorization: 'Bearer ' + await this.token(), 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); if (!r.ok && r.status !== 204) throw new Error(r.status === 403 ? 'Spotify refused. The account needs Premium and must be on your app\u2019s user list.' : r.status === 404 ? 'Paste a playlist link to start with.' : `Spotify answered with an error (${r.status}).`);
  }
  toggle() { return this.p?.togglePlay(); } next() { return this.p?.nextTrack(); } pause() { this.p?.pause(); } volume(v) { this.p?.setVolume(v); }
}
