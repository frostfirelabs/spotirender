const SpotifyWebApi = require('spotify-web-api-node');
const express = require('express');
const app = express();

// Initialize the SDK with your secrets
const spotifyApi = new SpotifyWebApi({
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  redirectUri: process.env.REDIRECT_URI
});

// 1. LOGIN
app.get('/login', (req, res) => {
  const scopes = ['user-read-private', 'user-read-email', 'playlist-read-private', 'streaming'];
  res.redirect(spotifyApi.createAuthorizeURL(scopes));
});

// 2. CALLBACK (The clean way)
app.get('/callback', async (req, res) => {
  const error = req.query.error;
  const code = req.query.code;

  if (error) {
    console.error('Callback Error:', error);
    res.send(`Callback Error: ${error}`);
    return;
  }

  try {
    const data = await spotifyApi.authorizationCodeGrant(code);
    const access_token = data.body['access_token'];
    const refresh_token = data.body['refresh_token'];
    const expires_in = data.body['expires_in'];

    // Set the wrapper's tokens
    spotifyApi.setAccessToken(access_token);
    spotifyApi.setRefreshToken(refresh_token);

    // Pass token to frontend (usually via cookie or URL hash)
    res.redirect(`/#access_token=${access_token}`);
  } catch (error) {
    console.error('Error getting Tokens:', error);
    res.send(`Error getting Tokens: ${error}`);
  }
});

// 3. SEARCH & RECOMMEND (Using SDK methods)
app.get('/api/recommend', async (req, res) => {
    // Note: In a real app, you must set the user's specific access token here
    // spotifyApi.setAccessToken(req.headers.authorization); 
    
    const seed_track_id = req.query.id;
    
    try {
        const data = await spotifyApi.getRecommendations({ 
            seed_tracks: [seed_track_id], 
            limit: 10 
        });
        res.json(data.body);
    } catch (err) {
        res.status(400).send(err);
    }
});