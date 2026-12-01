# Login-Limit gegen Passwort-Raten

Begrenzt die Zahl falscher Passwörter beim Login, damit niemand ein Passwort durch massenhaftes Ausprobieren (Brute Force) erraten kann.

**Regel:** Nach **5 Fehlversuchen in 15 Minuten** für dieselbe Kombination aus **E-Mail und IP** wird diese Kombination gesperrt. Ein erfolgreicher Login setzt den Zähler zurück.

## Ausgangszustand

- Der Login läuft als Server Action: `loginAction()` → `signIn()` in `authService.ts` → `signInWithPassword()` bei Supabase Auth.
- Supabase Auth hat ein eingebautes Limit: **30 Anmeldeversuche pro 5 Minuten pro IP** (Dashboard → Authentication → Rate Limits).
- Dieses Limit reicht bei uns nicht aus:
  1. **Es zählt die falsche IP.** Weil der Login über unseren Next.js-Server läuft, sieht Supabase die IP des Servers, nicht die des Nutzers. Alle Nutzer teilen sich einen Zähler. Ein Angreifer könnte ihn aufbrauchen und damit **alle** aussperren.
  2. **Es schützt kein einzelnes Konto.** Wer langsam genug rät, bleibt unter dem Limit und kann ein Passwort beliebig lange durchprobieren.

## Entscheidung und Begründung

| Entscheidung | Warum | Verworfene Alternative |
|---|---|---|
| Eigener Zähler zusätzlich zum Supabase-Limit | Schützt jedes Konto einzeln und hängt nicht an der Server-IP | Nur das Supabase-Limit, siehe Ausgangszustand |
| Zählen pro **E-Mail und IP** | Ein Angreifer sperrt nur sich selbst | Nur pro E-Mail: Ein Angreifer könnte mit 5 falschen Versuchen **jedes fremde Konto** aussperren |
| Zähler in der **Datenbank** | Auf Vercel laufen mehrere Server-Instanzen parallel und verlieren ihren Speicher beim Neustart | Zähler im Arbeitsspeicher des Servers: lückenhaft |
| Zugriff nur über **Funktionen** (`security definer`), Tabelle selbst gesperrt | Beim Login ist noch niemand eingeloggt (Rolle `anon`). `anon` darf nur genau diese Funktionen aufrufen, nicht die Tabelle lesen oder ändern | Tabelle für `anon` freigeben: Jeder könnte Einträge lesen oder löschen |
| Zurücksetzen nur **eingeloggt** und nur für die **eigene** E-Mail | Sonst könnte ein Angreifer seinen eigenen Zähler direkt per API löschen und unbegrenzt weiterraten | Eine Funktion „speichern oder zurücksetzen“ für `anon` |
| Gleitendes Fenster statt fester Sperrzeit | Einfach umzusetzen, ergibt höchstens 5 Versuche pro 15 Minuten | Feste Sperre ab dem 5. Versuch: braucht eine zusätzliche Spalte |
| E-Mail wird klein geschrieben gespeichert | Sonst ließe sich die Sperre mit `Test@…` statt `test@…` umgehen | |
| Sperre gilt auch für E-Mails ohne Konto | Die Meldung verrät so nicht, ob ein Konto existiert, passend zu den allgemeinen Login-Fehlermeldungen | |

## Umsetzung

### Datenbank (im SQL Editor ausgeführt)

Kein Migrationswerkzeug im Projekt, daher hier festgehalten:

```sql
create table public.login_attempt (
  id bigint generated always as identity primary key,
  email text not null,
  ip text not null,
  attempted_at timestamptz not null default now()
);

create index login_attempt_lookup
  on public.login_attempt (email, ip, attempted_at);

alter table public.login_attempt enable row level security;
revoke all on table public.login_attempt from anon, authenticated;

create or replace function public.is_login_blocked(p_email text, p_ip text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select count(*) >= 5
  from public.login_attempt
  where email = lower(p_email)
    and ip = p_ip
    and attempted_at > now() - interval '15 minutes';
$$;

create or replace function public.record_failed_login(p_email text, p_ip text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.login_attempt (email, ip) values (lower(p_email), p_ip);
  delete from public.login_attempt where attempted_at < now() - interval '1 day';
end;
$$;

create or replace function public.clear_login_attempts(p_ip text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.login_attempt
  where email = lower((select auth.jwt() ->> 'email'))
    and ip = p_ip;
$$;

revoke execute on function public.is_login_blocked(text, text) from public;
revoke execute on function public.record_failed_login(text, text) from public;
revoke execute on function public.clear_login_attempts(text) from public;

grant execute on function public.is_login_blocked(text, text) to anon, authenticated;
grant execute on function public.record_failed_login(text, text) to anon, authenticated;
grant execute on function public.clear_login_attempts(text) to authenticated;
```

| Funktion | Aufgabe | Wer darf |
|---|---|---|
| `is_login_blocked(email, ip)` | `true`, wenn 5 Fehlversuche in 15 Minuten | `anon`, `authenticated` |
| `record_failed_login(email, ip)` | speichert einen Fehlversuch, räumt Einträge älter als 1 Tag auf | `anon`, `authenticated` |
| `clear_login_attempts(ip)` | löscht nach erfolgreichem Login die eigenen Fehlversuche | nur `authenticated` |

`set search_path = ''` ist die von Supabase empfohlene Absicherung für `security definer`: Niemand kann der Funktion eine gleichnamige Tabelle aus einem anderen Schema unterschieben.

Geprüft mit dem Publishable Key (ohne Login): Tabelle lesen → 401, `is_login_blocked` → 200, `clear_login_attempts` → 401.

### Code

**`actions.ts` → `getClientIp()`** liest die IP aus dem Header `x-forwarded-for` (erster Eintrag, die weiteren sind Proxys), sonst `x-real-ip`, sonst `unknown`. Das Lesen von Headern gehört zu HTTP und bleibt deshalb in der Server Action. `authService.ts` bekommt die IP nur als Parameter.

**`authService.ts` → `signIn(email, password, ip)`:**

1. `is_login_blocked` fragen. Ist die Kombination gesperrt, sofort abbrechen mit „Too many failed attempts. Please try again later.“, **ohne** Supabase Auth zu fragen, also auch mit richtigem Passwort.
2. `signInWithPassword()` wie bisher.
3. Bei `invalid_credentials` → `record_failed_login`. Andere Fehler zählen nicht, z. B. `email_not_confirmed`: Da war das Passwort richtig.
4. Bei Erfolg → `clear_login_attempts`. Erst jetzt ist der Client eingeloggt, und die Datenbank erlaubt das Löschen nur für die eigene E-Mail.

| Fall | Verhalten | Begründung |
|---|---|---|
| Sperrprüfung schlägt fehl (z. B. Datenbank nicht erreichbar) | Login wird abgelehnt | **Fail Closed:** Ein kaputter Schutz darf nicht zu unbegrenztem Raten führen |
| Speichern oder Zurücksetzen schlägt fehl | Nur Log-Ausgabe, Login-Ergebnis bleibt | Der Nutzer soll nicht wegen eines Zählers scheitern, obwohl sein Passwort richtig ist |

## Grenzen

- **Direkter Aufruf von Supabase Auth:** Mit dem öffentlichen Publishable Key lässt sich Supabase Auth auch direkt ansprechen, an unserem Server vorbei. Dort greift nur das Supabase-Limit (30 Versuche pro 5 Minuten, dann mit der echten IP des Angreifers). Vollständig schließen ließe sich das nur in Supabase Auth selbst, z. B. mit dem eingebauten CAPTCHA. Das ist ein eigener späterer Schritt.
- **IP aus `x-forwarded-for`:** Auf Vercel setzt die Plattform diesen Header. Lokal fehlt er oder lässt sich frei setzen, dort ist die IP also nicht verlässlich.
- **Wechselnde IPs:** Ein Angreifer mit vielen IP-Adressen bekommt pro IP 5 Versuche. Das bremst stark, verhindert es aber nicht ganz.
