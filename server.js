const express = require('express');
const SpotifyWebApi = require('spotify-web-api-node');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// Helper to get a fresh SDK instance for each request
// This prevents one user's token from leaking to another user
const getSpotifyApi = (token) => {
    const api = new SpotifyWebApi({
        clientId: process.env.CLIENT_ID,
        clientSecret: process.env.CLIENT_SECRET,
        redirectUri: process.env.REDIRECT_URI
    });
    if (token) api.setAccessToken(token);
    return api;
};

// --- LOGIN ROUTES ---

app.get('/login', (req, res) => {
    const api = getSpotifyApi();
    // distinct scopes for playlists and streaming
    const scopes = ['user-read-private', 'user-read-email', 'playlist-read-private', 'playlist-read-collaborative'];
    res.redirect(api.createAuthorizeURL(scopes));
});

app.get('/callback', async (req, res) => {
    const error = req.query.error;
    const code = req.query.code;
    const api = getSpotifyApi();

    if (error) {
        console.error('Callback Error:', error);
        res.send(`Callback Error: ${error}`);
        return;
    }

    try {
        const data = await api.authorizationCodeGrant(code);
        const access_token = data.body['access_token'];
        const refresh_token = data.body['refresh_token'];
        const expires_in = data.body['expires_in'];

        // Redirect back to home with token in hash so frontend can grab it
        res.redirect(`/#access_token=${access_token}&refresh_token=${refresh_token}`);
    } catch (error) {
        console.error('Error getting Tokens:', error);
        res.send(`Error getting Tokens: ${error}`);
    }
});

// --- API FEATURES ---

// Middleware to extract token from header
const requireToken = (req, res, next) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(401).json({ error: 'No token provided' });
    req.spotifyApi = getSpotifyApi(token); // Initialize SDK with user's token
    next();
};

// 1. SEARCH
app.get('/api/search', requireToken, async (req, res) => {
    const query = req.query.q;
    try {
        const data = await req.spotifyApi.searchTracks(query, { limit: 20 });
        res.json(data.body.tracks.items);
    } catch (err) {
        res.status(400).json(err);
    }
});

// 2. RECOMMENDATIONS (Similar Songs)
app.get('/api/recommend', requireToken, async (req, res) => {
    const seed_track = req.query.seed_track;
    try {
        const data = await req.spotifyApi.getRecommendations({
            seed_tracks: [seed_track],
            limit: 20
        });
        res.json(data.body.tracks);
    } catch (err) {
        res.status(400).json(err);
    }
});

// 3. GET USER PLAYLISTS
app.get('/api/playlists', requireToken, async (req, res) => {
    try {
        const data = await req.spotifyApi.getUserPlaylists({ limit: 50 });
        res.json(data.body.items);
    } catch (err) {
        res.status(400).json(err);
    }
});

// 4. GET SONGS FROM PLAYLIST
app.get('/api/playlists/:id/tracks', requireToken, async (req, res) => {
    try {
        const data = await req.spotifyApi.getPlaylistTracks(req.params.id, { limit: 20 });
        // Map the structure to match standard track objects
        const tracks = data.body.items.map(item => item.track).filter(t => t !== null);
        res.json(tracks);
    } catch (err) {
        res.status(400).json(err);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});