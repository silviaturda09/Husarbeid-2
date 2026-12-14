# Husarbeid

## Starte prosjektet
    npm install
    npm run seed
    npm start

Åpne http://localhost:3000

Testbrukere: silvia / silvia123, viorica / viorica123, adrian / adrian123

Valgfritt: lag filen `.env` med `SESSION_SECRET=en-lang-tilfeldig-tekst`.

## API-endepunkter
| Metode | Adresse      | Innlogging | Hva                              |
|--------|--------------|------------|----------------------------------|
| POST   | /api/login   | nei        | Logger inn (username, password)  |
| POST   | /api/logout  | ja         | Logger ut                        |
| GET    | /api/me      | ja         | Innlogget bruker                 |
| GET    | /api/chores  | ja         | Alle oppgaver                    |
| GET    | /api/records | ja         | Siste 200 utførte i familien     |
| POST   | /api/records | ja         | Registrerer (chore_id, completed_at valgfri) |
| GET    | /api/stats   | ja         | Antall og poeng per medlem (?from=dato) |

## Databasemodell
```mermaid
erDiagram
    household ||--o{ users : har
    users ||--o{ chore_records : utforer
    chores ||--o{ chore_records : registreres
    household { int id PK
        text household_name }
    users { int id PK
        text name
        text username UK
        text email UK
        text password_hash
        text role
        int household_id FK }
    chores { int id PK
        text title
        int points }
    chore_records { int id PK
        int user_id FK
        int chore_id FK
        text completed_at }
```

## Innlogging og rettigheter
Passord lagres som bcrypt-hash. Etter innlogging lagres brukeren i en sesjon (express-session).
Alle API-endepunkter unntatt innlogging krever sesjon. Brukere ser bare data fra egen familie.
Rollen `admin` lagres, men har foreløpig ingen egne rettigheter.

## Bruk av KI
Claude (KI) har hjulpet med å finne feil, skrive deler av koden (server, dashboard, CSS, seed) og denne README-filen.
