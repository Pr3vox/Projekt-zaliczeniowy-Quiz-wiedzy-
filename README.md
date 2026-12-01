# Quiz wiedzy (TypeScript) – podział pracy

| Osoba | Pliki | Zakres |
|---|---|---|
| 1 – Dane | `src/dane.ts`, `src/data/quiz.json` | modele, walidacja JSON (strażniki typów), localStorage, 20 pytań |
| 2 – Logika | `src/logika.ts` | klasa `Sesja`: losowanie, nawigacja, timer, limit czasu, liczniki, wynik |
| 3 – Interfejs | `src/interfejs.ts`, `index.html`, `style.css` | renderery widoków, sterowanie aplikacją, timer w UI |

Uruchomienie: `npm install`, potem `npm start`. Kontrola typów: `npm run check`.

## Git (wymagana historia wkładu każdej osoby)
Każda osoba commituje swoje pliki z własnego konta/`git config user.name`:
```
git add <swoje pliki>
git commit -m "opis zmiany"
git push
```
Najlepiej osobna gałąź na osobę (`osoba1-dane`, `osoba2-logika`, `osoba3-interfejs`) i merge do `main`.
