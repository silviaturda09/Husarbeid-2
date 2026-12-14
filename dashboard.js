// Prescurtare: $('week') găsește elementul cu id="week"
const $ = (id) => document.getElementById(id);
// Culorile membrilor familiei
const COLORS = ['#e287d9', '#8a3cc9', '#6359f0'];
// Numele scurte ale zilelor
const DAYS = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'];
// Utilizatorul logat
let user;
// Ziua pe care ai apăsat (la început, azi)
let selectedDay = new Date().toDateString(); // dagen som vises under ukeplanen

// O funcție pentru toate cererile către server
async function api(url, options) {
    const response = await fetch(url, options);

    // Dacă sesiunea a expirat, înapoi la login
    if (response.status === 401) {
        window.location.href = '/';
        throw new Error('Ikke innlogget');
    }

    const data = await response.json();

    // Dacă serverul trimite eroare, o transmitem mai departe
    if (!response.ok) {
        throw new Error(data.message);
    }

    return data;
}

// Creează un element HTML; textContent este sigur față de cod străin
function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
}

// Fiecare utilizator primește mereu aceeași culoare
const color = (userId) => COLORS[(userId - 1) % COLORS.length];

// Găsește lunea din săptămâna curentă, la ora 00:00
function monday() {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (date.getDay() + 6) % 7);
    return date;
}

// Scrie data frumos: „I dag”, „I går” sau ziua
function formatTime(iso) {
    const date = new Date(iso);
    const time = date.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === new Date().toDateString()) return `I dag, ${time}`;
    if (date.toDateString() === yesterday.toDateString()) return `I går, ${time}`;
    if (date >= monday()) return `${DAYS[(date.getDay() + 6) % 7]}, ${time}`;
    return `${date.toLocaleDateString('nb-NO')}, ${time}`;
}

// Pune în câmpul „Når?” ora de acum
function resetTime() {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    $('when').value = now.toISOString().slice(0, 16);
    delete $('when').dataset.changed;
}

// Desenează cele 7 zile
function showWeek(records) {
    // Golește săptămâna înainte de a o desena
    $('week').replaceChildren();

    // Pentru fiecare zi, de luni până duminică
    DAYS.forEach((name, index) => {
        const date = monday();
        date.setDate(date.getDate() + index);
        const isToday = date.toDateString() === new Date().toDateString();

        // Fiecare zi este un buton
        const day = element('button', undefined, isToday ? 'day today' : 'day');
        day.type = 'button';
        // Colorează ziua aleasă
        if (date.toDateString() === selectedDay) day.classList.add('selected');
        // Spune cititoarelor de ecran care zi e apăsată
        day.setAttribute('aria-pressed', date.toDateString() === selectedDay);
        // Când apeși: ține minte ziua și desenează din nou
        day.addEventListener('click', () => {
            selectedDay = date.toDateString();
            showWeek(records);
        });
        // Scrie numele zilei
        day.appendChild(element('strong', name));
        if (isToday) day.appendChild(element('small', 'I dag'));

        // Lista celor care au făcut ceva în ziua aceea (fără dubluri)
        const people = new Map();
        for (const record of records) {
            if (new Date(record.completed_at).toDateString() === date.toDateString()) {
                people.set(record.user_id, record.name);
            }
        }
        // O căsuță colorată cu inițiala fiecăruia
        for (const [id, person] of people) {
            const box = element('span', person[0]);
            box.style.background = color(id);
            box.title = person;
            day.appendChild(box);
        }
        // Pune ziua în pagină
        $('week').appendChild(day);
    });

    // Titlul cu numele zilei alese
    const weekday = new Date(selectedDay).toLocaleDateString('nb-NO', { weekday: 'long' });
    $('dayTitle').textContent = weekday[0].toUpperCase() + weekday.slice(1);

    // Păstrează doar treburile din ziua aleasă
    const dayRecords = records.filter((r) => new Date(r.completed_at).toDateString() === selectedDay);
    // Le afișează ca „Nume - treabă”
    $('todayList').replaceChildren(...dayRecords.map((r) => element('li', `${r.name} - ${r.title}`)));
    // Dacă nu e nimic, scriem asta
    if (dayRecords.length === 0) $('todayList').appendChild(element('li', 'Ingen oppgaver denne dagen'));
}

// Umple tabelul cu toate treburile făcute
function showHistory(records) {
    $('historyBody').replaceChildren(...records.map((record) => {
        const row = element('tr');
        row.append(
            element('td', record.title, 'title'),
            element('td', record.name, 'who'),
            element('td', formatTime(record.completed_at), 'time'),
            element('td', record.points, 'points')
        );
        return row;
    }));
}

// Calculează și afișează statistica
function showStats(stats) {
    // Numărul total de treburi
    const total = stats.reduce((sum, p) => sum + p.total, 0);
    // Totalul de puncte
    const points = stats.reduce((sum, p) => sum + p.points, 0);
    // Cel mai mare număr, pentru lungimea barelor
    const max = Math.max(1, ...stats.map((p) => p.total));
    // Cine are cele mai multe treburi
    const top = total ? stats.filter((p) => p.total === stats[0].total).map((p) => p.name).join(' og ') : '–';

    $('totalTasks').textContent = total;
    $('totalPoints').textContent = points;
    $('topName').textContent = top;
    $('summary').textContent = `Totalt: ${total} oppgaver · ${points} poeng`;
    $('topLine').textContent = `Flest oppgaver: ${top}`;

    // Desenează o bară pentru fiecare persoană
    $('bars').replaceChildren(...stats.map((person) => {
        const row = element('div', undefined, 'bar-row');
        const text = element('p');
        text.append(element('strong', person.name), element('span', `${person.total} oppgaver`));
        const bar = element('div', undefined, 'bar');
        const fill = element('div');
        fill.style.width = `${person.total / max * 100}%`;
        fill.style.background = color(person.id);
        bar.appendChild(fill);
        row.append(text, bar);
        return row;
    }));
}

// Ia datele de la server și actualizează ecranele
async function loadData() {
    const [records, stats] = await Promise.all([
        api('/api/records'),
        api(`/api/stats?from=${monday().toISOString()}`)
    ]);
    showWeek(records);
    showHistory(records);
    showStats(stats);
}

// Ia lista de treburi și o afișează
async function loadChores() {
    const chores = await api('/api/chores');

    for (const chore of chores) {
        // Varianta din formular (se poate bifa)
        const item = element('li');
        const label = element('label', undefined, 'choice');
        const radio = element('input');
        radio.type = 'radio';
        radio.name = 'chore';
        radio.value = chore.id;
        radio.required = true;
        label.append(radio, element('strong', chore.title), element('span', `${chore.points} poeng`));
        item.appendChild(label);
        $('choreList').appendChild(item);

        // Lista rapidă de pe telefon
        const quick = element('li');
        const link = element('a');
        link.href = '#registrer';
        link.append(element('strong', chore.title), element('span', `${chore.points} poeng`));
        link.addEventListener('click', () => {
            radio.checked = true;
            resetTime();
        });
        quick.appendChild(link);
        $('quickList').appendChild(quick);
    }
}

// Arată ecranul după adresă: #uke, #statistikk etc.
function showView() {
    const view = location.hash.slice(1);
    const valid = ['uke', 'registrer', 'statistikk', 'historie'].includes(view);
    document.body.dataset.view = valid ? view : 'uke';
    window.scrollTo(0, 0);
}

// Ce se întâmplă când apeși „Registrer”
$('recordForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.submitter;
    // Treaba aleasă
    const selected = document.querySelector('input[name="chore"]:checked');
    // Datele trimise la server
    const body = { chore_id: Number(selected.value) };
    // Trimitem data doar dacă ai schimbat-o
    if ($('when').dataset.changed) body.completed_at = new Date($('when').value).toISOString();

    // Blochează butonul ca să nu salvezi de două ori
    button.disabled = true; // hindrer dobbeltklikk

    try {
        // Trimite înregistrarea cu POST
        const data = await api('/api/records', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        // Reîncarcă datele și golește formularul
        await loadData();
        event.target.reset();
        resetTime();
        location.hash = 'uke';
        $('message').textContent = data.message;
    } catch (error) {
        $('message').textContent = error.message;
    }

    button.disabled = false;
});

// Ține minte că ai modificat data
$('when').addEventListener('input', () => { $('when').dataset.changed = 'yes'; });

// Butonul „Logg ut”
$('logoutButton').addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST' });
    window.location.href = '/';
});

// Când se schimbă adresa, schimbăm ecranul
window.addEventListener('hashchange', () => {
    $('message').textContent = '';
    showView();
});

// Ce se întâmplă la deschiderea paginii
async function start() {
    showView();
    resetTime();

    try {
        user = await api('/api/me');
        $('welcome').textContent = `Hei, ${user.name}`;
        $('question').textContent = `Hva har du gjort, ${user.name}?`;
        await Promise.all([loadChores(), loadData()]);
    } catch (error) {
        $('message').textContent = 'Kunne ikke hente data. Prøv igjen.';
    }
}

// Pornește totul
start();
