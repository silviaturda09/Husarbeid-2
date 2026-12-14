// Conexiunea la baza de date
const db = require('./database');
// Pentru criptarea parolelor
const bcrypt = require('bcrypt');

// Utilizatorii de test
const users = [
    { name: 'Silvia', username: 'silvia', password: 'silvia123', role: 'admin' },
    { name: 'Viorica', username: 'viorica', password: 'viorica123', role: 'member' },
    { name: 'Adrian', username: 'adrian', password: 'adrian123', role: 'member' }
];

// Treburile de test, fiecare cu 3 puncte
// Fiecare treabă cu punctele ei: schimbă numerele cum vrei
const chores = [
    { title: 'Ta ut søppel', points: 2 },
    { title: 'Lage middag', points: 5 },
    { title: 'Støvsuge stua', points: 4 },
    { title: 'Vaske opp', points: 3 },
    { title: 'Rydde rommet', points: 3 }
];
// Funcția care pune datele de test; adaugă doar ce lipsește
async function seed() {

    // Caută familia
    let household = db.prepare('SELECT id FROM household WHERE household_name = ?').get('Turda Family');

    // Dacă nu există, o creează
    if (!household) {
        const result = db.prepare('INSERT INTO household (household_name) VALUES (?)').run('Turda Family');
        household = { id: result.lastInsertRowid };
    }

    // Trece prin fiecare utilizator
    for (const user of users) {
        const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(user.username);

        if (!exists) {
            // Transformă parola în hash; parola nu se salvează ca text
            const passwordHash = await bcrypt.hash(user.password, 10);

            // Salvează utilizatorul
            db.prepare(`
                INSERT INTO users (name, username, email, password_hash, role, household_id)
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(user.name, user.username, `${user.username}@example.com`, passwordHash, user.role, household.id);
        }
    }

    // Adaugă treburile care lipsesc
    for (const chore of chores) {
    const exists = db.prepare('SELECT id FROM chores WHERE title = ?').get(chore.title);

    if (!exists) {
        // Treaba nu există: o adăugăm
        db.prepare('INSERT INTO chores (title, points) VALUES (?, ?)').run(chore.title, chore.points);
    } else {
        // Treaba există: îi actualizăm punctele
        db.prepare('UPDATE chores SET points = ? WHERE id = ?').run(chore.points, exists.id);
    }
}

    // Numără înregistrările existente
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM chore_records').get();

    // Punem exemple doar dacă tabelul e gol
    if (count === 0) {
        // Fiecare exemplu: cine, ce și în ce zi (0 = luni)
        const examples = [
            ['silvia', 'Ta ut søppel', 0], ['viorica', 'Lage middag', 0], ['adrian', 'Vaske opp', 0],
            ['adrian', 'Rydde rommet', 1], ['silvia', 'Vaske opp', 1], ['viorica', 'Støvsuge stua', 1],
            ['silvia', 'Lage middag', 2], ['viorica', 'Rydde rommet', 2], ['adrian', 'Ta ut søppel', 2],
            ['silvia', 'Ta ut søppel', 3], ['viorica', 'Støvsuge stua', 3]
        ];

        const today = new Date();
        // Câte zile au trecut de luni
        const daysSinceMonday = (today.getDay() + 6) % 7;

        // Salvează fiecare exemplu
        for (const [username, title, day] of examples) {
            // Sare peste zilele din viitor
            if (day > daysSinceMonday) continue;

            // Calculează data zilei respective
            const date = new Date(today);
            date.setDate(today.getDate() - daysSinceMonday + day);
            date.setHours(7, 30, 0, 0);
            const completedAt = new Date(Math.min(date.getTime(), Date.now())).toISOString();

            // Găsește ID-urile și salvează înregistrarea
            db.prepare(`
                INSERT INTO chore_records (user_id, chore_id, completed_at)
                SELECT users.id, chores.id, ?
                FROM users, chores
                WHERE users.username = ? AND chores.title = ?
            `).run(completedAt, username, title);
        }
    }

    console.log('Testdata er klare!');
}

// Pornește funcția
seed();
