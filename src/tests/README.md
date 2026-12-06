Um alle Abhängigkeiten herunterzuladen:

in src-Ordner

npm install

und

npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event


Um die Test zu starten
"npx vitest run" im src Ordner

Für Integrationstest verwenden wir eine lokale Supabase Instanz die wir über einen Docker starten,
die Einrichtung (im src-Ordner):

npm install -D supabase

npx supabase init

npx supabase start
(kann etwas länger dauern beim ersten Start)

npx supabase status
--> Daten in .env.test Ordner legen (einfach neben den anderen)

wenn man den Docker anhalten will:
npx supabase stop
(mit start wieder startbar)
