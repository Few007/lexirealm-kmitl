// Optional cloud real-time sync configuration.
// Leave firebaseConfig null to use the built-in local Node.js SSE sync server
// (plus BroadcastChannel / localStorage fallback when opened directly).
window.GAME_CONFIG = {
  totalTimeSeconds: 300, // 05:00 minutes
  pointsPerQuestion: 4,  // 20 questions * 4 = 80 points
  firebaseConfig: null
  /*
  // Example Firebase Realtime Database config:
  firebaseConfig: {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    databaseURL: "https://YOUR_PROJECT-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "YOUR_PROJECT",
    appId: "YOUR_APP_ID"
  }
  */
};
