Um alle Abhängigkeiten herunterzuladen:

in src-Ordner

npm install

und

npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event


Um die Test zu starten
"npx vitest run" im src Ordner


Integrationstests - bitte erst komplett durchlesen!

Für Integrationstest verwenden wir eine lokale Supabase Instanz die wir über einen Docker starten,
die Einrichtung (im src-Ordner):

Grundlage: Docker müssen installiert sein (https://www.docker.com/)

npm install

npx supabase start
(kann etwas länger dauern beim ersten Start)
(falls er fragt ob er Supabase installieren soll - ja)

nach supabase start sollte eine Ausgabe in die Konsole kommen

Diese .env Dateien NICHT auf Github pushen
1. erstellt ein NEUES ".env.test" file neben dem bereits bestehenden
2. tragt dort:
"
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<Hier den Key eintragen der euch unter diesem Namen in der Konsole angezeigt wird müsste so aussehen>
SUPABASE_SECRET_KEY=
"

danach sollten Tests mit
    "npm run test:integration"
    falls danach nochmal ausführen oder fehler kommt
    npx supabase db reset --local
laufen.


nach einmaligen setup nurnoch:

wenn man den Docker anhalten will:
"npx supabase stop"
(mit start wieder startbar)
npx supabase db reset --local