// Firebase-Zugangsdaten für die Web-App. Diese Werte sind NICHT geheim
// (die Sicherheit steckt in den Firestore-Regeln). Aus der Firebase-Konsole:
// Projekt-Einstellungen -> Allgemein -> Deine Apps -> Web-App -> SDK-Konfiguration.
// Solange apiKey/projectId leer sind, läuft die App im lokalen Modus (ohne Login/Sync).
export const firebaseConfig = {
  // apiKey: '...',
  // authDomain: 'dein-projekt.firebaseapp.com',
  // projectId: 'dein-projekt',
  // appId: '1:...:web:...'
};

// Nur diese Google-Konten dürfen rein. Leer = jeder angemeldete Nutzer (sieht aber nur eigene Daten).
export const ALLOWED_EMAILS = ['eeugenisaev@gmail.com'];
