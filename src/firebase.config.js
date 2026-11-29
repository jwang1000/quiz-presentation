// Paste your Firebase web app config here (Firebase console → Project settings
// → General → Your apps → SDK setup and configuration → "Config").
//
// These values are NOT secrets: they identify your project to the browser and
// are visible in any deployed Firebase site. Access is controlled by the
// security rules in database.rules.json.
//
// While apiKey is left as the placeholder, the app runs in "local mode":
// slides work with the keyboard, but there's no host control or quiz.
export const firebaseConfig = {

  apiKey: "AIzaSyBqNr2K7idp1BtbPCHTl954JQ55J5O_dag",

  authDomain: "book-club-quiz-9bb4f.firebaseapp.com",

  databaseURL: "https://book-club-quiz-9bb4f-default-rtdb.firebaseio.com",

  projectId: "book-club-quiz-9bb4f",

  storageBucket: "book-club-quiz-9bb4f.firebasestorage.app",

  messagingSenderId: "83138256278",

  appId: "1:83138256278:web:21927d6beace646d5a51b7"

};


// The single host account (create it in Firebase console → Authentication →
// Users → Add user). The host page only asks for the password.
// Must match the email in database.rules.json.
export const HOST_EMAIL = 'host@quiz-presentation.example';
