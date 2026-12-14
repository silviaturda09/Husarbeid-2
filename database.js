// Biblioteca pentru SQLite
const Database = require('better-sqlite3'); //importa biblioteca SQLite
// Pentru calea către fișier
const path = require('path');

// Deschide baza de date (sau o creează)
const db = new Database(path.join(__dirname, 'husarbeid.db')); //creeaza sau deschide baza de date

// Activează verificarea relațiilor dintre tabele
db.pragma('foreign_keys = ON'); //activeaza verificarea relatiilor dintre tabele

// Mesaj în terminal
console.log('Database connected successfully!');

// Alte fișiere pot folosi baza de date
module.exports = db; //permite altor fisiere sa foloseasca baza de date


// Creăm tabelele doar dacă nu există deja
db.exec(`
CREATE TABLE IF NOT EXISTS household (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    household_name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'member',
    household_id INTEGER NOT NULL,
    FOREIGN KEY (household_id) REFERENCES household(id)
);
CREATE TABLE IF NOT EXISTS chores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    points INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS chore_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    chore_id INTEGER NOT NULL,
    completed_at TEXT NOT NULL,

    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (chore_id) REFERENCES chores(id)
);

`);

// Mesaj că tabelele sunt gata
console.log('All tables created successfully!');