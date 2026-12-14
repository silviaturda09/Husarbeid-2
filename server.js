// Citește setările secrete din fișierul .env (dacă există)
require('dotenv').config();
// Express = biblioteca cu care facem serverul
const express = require('express');
// Ajută la construirea căilor către fișiere
const path = require('path');
// Generează text aleator (pentru cheia secretă)
const crypto = require('crypto');
// Ține minte cine este logat
const session = require('express-session');
// Verifică parolele criptate (hash)
const bcrypt = require('bcrypt');
// Conexiunea la baza de date
const db = require('./database/database');

// Creăm aplicația (serverul)
const app = express();
// Portul: site-ul va fi la http://localhost:3000
const PORT = 3000;

// Serverul poate citi datele JSON trimise de browser
app.use(express.json());

// Pornim sesiunile
app.use(session({
    // Cheia cu care se semnează cookie-ul sesiunii
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    // Nu salvează sesiunea din nou dacă nu s-a schimbat
    resave: false,
    // Nu creează sesiune pentru cine nu s-a logat
    saveUninitialized: false,
    cookie: {
        // JavaScript din browser nu poate citi cookie-ul
        httpOnly: true,
        // Protejează de cereri trimise de pe alte site-uri
        sameSite: 'lax',
        // Sesiunea expiră după 1 oră
        maxAge: 1000 * 60 * 60
    }
}));

// Verificare: lasă să treacă doar utilizatorii logați
function requireLogin(req, res, next) {
    // Fără sesiune = eroare 401 (neautorizat)
    if (!req.session.user) {
        return res.status(401).json({ message: 'Du må være logget inn.' });
    }
    // Este logat, deci mergem mai departe
    next();
}

// Prima pagină: dacă ești logat mergi la dashboard, altfel la login
app.get('/', (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Pagina principală, doar pentru cei logați
app.get('/dashboard', (req, res) => {
    if (!req.session.user) {
        return res.redirect('/');
    }
    res.sendFile(path.join(__dirname, 'views', 'dashboard.html'));
});

// Fișierele din folderul public (CSS, JS, login) pot fi deschise de oricine
app.use(express.static(path.join(__dirname, 'public')));

// API pentru logare
app.post('/api/login', async (req, res, next) => {

    // Luăm numele și parola trimise
    const { username, password } = req.body || {};

    // Validare: ambele trebuie să fie text și să nu fie goale
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
        return res.status(400).json({ message: 'Skriv inn brukernavn og passord.' });
    }

    // Căutăm utilizatorul; semnul ? protejează de SQL injection
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim().toLowerCase());

    // Comparăm parola scrisă cu hash-ul din baza de date
    const passwordMatch = user && await bcrypt.compare(password, user.password_hash);

    // Același mesaj pentru nume greșit și parolă greșită
    if (!passwordMatch) {
        return res.status(401).json({ message: 'Feil brukernavn eller passord.' });
    }

    // Creăm o sesiune nouă (mai sigur)
    req.session.regenerate((error) => {
        if (error) {
            return next(error);
        }

        // Salvăm în sesiune cine s-a logat
        req.session.user = {
            id: user.id,
            name: user.name,
            username: user.username,
            role: user.role,
            household_id: user.household_id
        };

        // Trimitem răspunsul că logarea a reușit
        res.json({ message: 'Innlogging vellykket!' });
    });
});

// API pentru delogare
app.post('/api/logout', requireLogin, (req, res, next) => {
    // Ștergem sesiunea
    req.session.destroy((error) => {
        if (error) {
            return next(error);
        }
        // Ștergem și cookie-ul din browser
        res.clearCookie('connect.sid');
        res.json({ message: 'Du er logget ut.' });
    });
});

// Spune browserului cine este logat
app.get('/api/me', requireLogin, (req, res) => {
    res.json(req.session.user);
});

// Trimite lista de treburi
app.get('/api/chores', requireLogin, (req, res) => {
    res.json(db.prepare('SELECT id, title, points FROM chores ORDER BY id').all());
});

// Trimite treburile făcute
app.get('/api/records', requireLogin, (req, res) => {
    // JOIN leagă tabelele (nume și titlu); vezi doar familia ta, cele mai noi primele, maximum 200
    const records = db.prepare(`
        SELECT chore_records.id, chore_records.user_id, users.name, chores.title, chores.points, chore_records.completed_at
        FROM chore_records
        JOIN users ON users.id = chore_records.user_id
        JOIN chores ON chores.id = chore_records.chore_id
        WHERE users.household_id = ?
        ORDER BY chore_records.completed_at DESC
        LIMIT 200
    `).all(req.session.user.household_id);

    res.json(records);
});

// API pentru înregistrarea unei treburi
app.post('/api/records', requireLogin, (req, res) => {
    // ID-ul treburii alese
    const choreId = (req.body || {}).chore_id;

    // Validare: trebuie să fie număr întreg pozitiv
    if (!Number.isInteger(choreId) || choreId < 1) {
        return res.status(400).json({ message: 'Velg en gyldig oppgave.' });
    }

    // Verificăm că treaba există
    if (!db.prepare('SELECT id FROM chores WHERE id = ?').get(choreId)) {
        return res.status(404).json({ message: 'Oppgaven finnes ikke.' });
    }

    // Dacă nu se trimite o dată, folosim momentul de acum
    let completedAt = new Date();

    // Dacă se trimite o dată, o verificăm
    if (req.body.completed_at !== undefined) {
        completedAt = new Date(req.body.completed_at);
        const age = Date.now() - completedAt.getTime();

        // Refuzăm date invalide, din viitor sau mai vechi de 7 zile
        if (typeof req.body.completed_at !== 'string' || Number.isNaN(age) ||
            age < -60 * 1000 || age > 7 * 24 * 60 * 60 * 1000) {
            return res.status(400).json({ message: 'Velg et tidspunkt fra de siste 7 dagene.' });
        }
    }

    // Salvăm în baza de date; ID-ul utilizatorului vine din sesiune
    db.prepare('INSERT INTO chore_records (user_id, chore_id, completed_at) VALUES (?, ?, ?)')
        .run(req.session.user.id, choreId, completedAt.toISOString());

    // 201 = s-a creat ceva nou
    res.status(201).json({ message: 'Oppgaven er registrert!' });
});

// Statistica pentru fiecare membru
app.get('/api/stats', requireLogin, (req, res) => {
    // Data de la care numărăm (de exemplu luni)
    const from = new Date(req.query.from || 0);

    // Dacă data e greșită, trimitem eroare
    if (Number.isNaN(from.getTime())) {
        return res.status(400).json({ message: 'Ugyldig dato.' });
    }

    // COUNT numără, SUM adună punctele; LEFT JOIN arată și pe cei care n-au făcut nimic
    const stats = db.prepare(`
        SELECT users.id, users.name,
               COUNT(chore_records.id) AS total,
               COALESCE(SUM(chores.points), 0) AS points
        FROM users
        LEFT JOIN chore_records ON chore_records.user_id = users.id AND chore_records.completed_at >= ?
        LEFT JOIN chores ON chores.id = chore_records.chore_id
        WHERE users.household_id = ?
        GROUP BY users.id
        ORDER BY total DESC, users.id
    `).all(from.toISOString(), req.session.user.household_id);

    res.json(stats);
});

// Pornim serverul
app.listen(PORT, () => {
    console.log(`Serveren kjører på http://localhost:${PORT}`);
});
