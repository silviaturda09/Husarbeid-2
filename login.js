// Formularul de login din pagină
const loginForm = document.getElementById('loginForm');
// Locul unde apare mesajul de eroare
const errorMessage = document.getElementById('errorMessage');

// Ce se întâmplă când apeși „Logg inn”
loginForm.addEventListener('submit', async (event) => {

    // Oprește reîncărcarea paginii
    event.preventDefault();

    // Citește ce ai scris la nume
    const username = document.getElementById('username').value;
    // Citește parola
    const password = document.getElementById('password').value;

    // Încercăm; dacă ceva eșuează, mergem la catch
    try {

        // fetch trimite datele la server
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: username,
                password: password
            })
        });

        // Citește răspunsul serverului
        const data = await response.json();

        // Dacă logarea a reușit
        if (response.ok) {

            // Mergem la pagina principală
            window.location.href = '/dashboard';

        // Altfel
        } else {

            // Afișăm mesajul de eroare
            errorMessage.textContent = `${data.message} Prøv igjen.`;
            // Facem roșu câmpul de parolă
            document.getElementById('password').classList.add('invalid');

        }

    // Dacă serverul nu răspunde
    } catch (error) {

        errorMessage.textContent = 'Noe gikk galt. Prøv igjen.';

    }

});