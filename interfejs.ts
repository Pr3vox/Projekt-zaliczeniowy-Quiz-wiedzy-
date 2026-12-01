/**
 * OSOBA 3 – INTERFEJS: renderery widoków i sterowanie aplikacją (punkt wejścia).
 */
import daneQuizu from "./data/quiz.json";
import { Quiz, Historia, WynikSesji, bledyQuizu, isQuiz, Magazyn } from "./dane";
import { Sesja } from "./logika";

// ========== RENDERERY ==========

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

export function formatCzas(ms: number): string {
  const s = Math.floor(ms / 1000);
  const sek = s % 60;
  return `${Math.floor(s / 60)}:${sek < 10 ? "0" : ""}${sek}`;
}

function przycisk(tekst: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", tekst);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

// ---------- Ekran startowy ----------
export interface AkcjeStartu { start(): void; kontynuuj(): void; }

export function renderStart(root: HTMLElement, quiz: Quiz, h: Historia, jestZapis: boolean, a: AkcjeStartu): void {
  root.replaceChildren();
  const u = quiz.ustawienia;
  const ul = el("ul");
  ul.append(
    el("li", `Liczba pytań: ${quiz.pytania.length}`),
    el("li", `Limit czasu na pytanie: ${u.limitCzasuSek !== undefined ? formatCzas(u.limitCzasuSek * 1000) : "brak"}`),
    el("li", `Próg zaliczenia: ${u.progZaliczenia}%`),
    el("li", `Ostatnia sesja: ${h.ostatniaSesja ? new Date(h.ostatniaSesja).toLocaleString("pl-PL") : "—"}`),
    el("li", `Najlepszy wynik: ${h.najlepszyWynik !== null ? h.najlepszyWynik + "%" : "—"}`),
    el("li", `Liczba podejść: ${h.liczbaPodejsc}`)
  );
  root.append(ul);
  const bar = el("div", undefined, "nawigacja");
  if (jestZapis) bar.append(przycisk("Kontynuuj", a.kontynuuj));
  bar.append(przycisk("Rozpocznij quiz", a.start));
  root.append(bar);
}

// ---------- Widok pytania ----------
export interface AkcjePytania {
  wybierz(orig: number): void;
  zatwierdz(): void;
  poprzednie(): void;
  nastepne(): void;
  zakoncz(): void;
}

/** Buduje widok pytania; zwraca funkcję odświeżającą statystyki i blokady przycisków. */
export function renderPytanie(root: HTMLElement, s: Sesja, a: AkcjePytania): () => void {
  root.replaceChildren();
  const p = s.pytanie;
  const o = s.odp;
  const zam = s.zamkniete(o);

  const panel = el("div", undefined, "panel");
  const spPyt = el("span"), spCzas = el("span"), spSes = el("span"), spLicz = el("span");
  panel.append(spPyt, spCzas, spSes, spLicz);
  root.append(panel);

  if (p.kategoria) root.append(el("p", `Kategoria: ${p.kategoria}`));
  root.append(el("h2", p.tresc));

  const lista = el("div");
  s.stan.kolejnoscOdp[s.stan.biezace].forEach((orig) => {
    const label = el("label", undefined, "opcja");
    const inp = el("input");
    inp.type = "radio";
    inp.name = "odp";
    inp.checked = o.wybrana === orig && !o.bezOdpowiedzi;
    inp.disabled = zam;
    inp.addEventListener("change", () => a.wybierz(orig));
    label.append(inp, el("span", " " + p.odpowiedzi[orig]));
    if (zam) {
      if (orig === p.poprawna) label.classList.add("poprawna");
      else if (o.zatwierdzona && o.wybrana === orig) label.classList.add("bledna");
    }
    lista.append(label);
  });
  root.append(lista);

  if (o.zatwierdzona) root.append(el("p", o.wybrana === p.poprawna ? "Dobrze!" : "Niestety…", "komunikat"));
  if (o.bezOdpowiedzi) root.append(el("p", "Niestety… Czas minął – brak odpowiedzi.", "komunikat"));

  const bPoprz = przycisk("Poprzednie", a.poprzednie);
  const bZatw = przycisk("Zatwierdź", a.zatwierdz);
  const bNast = przycisk("Następne", a.nastepne);
  const bZak = przycisk("Zakończ", a.zakoncz);
  const nav = el("div", undefined, "nawigacja");
  nav.append(bPoprz, bZatw, bNast, bZak);
  root.append(nav);
  const podpowiedz = el("p", undefined, "podpowiedz");
  root.append(podpowiedz);

  const odswiez = (): void => {
    const l = s.liczniki();
    spPyt.textContent = `Pytanie ${s.stan.biezace + 1}/${s.liczbaPytan}`;
    spCzas.textContent = `Czas: ${formatCzas(o.czasMs)}${s.limitMs !== null ? " / " + formatCzas(s.limitMs) : ""}`;
    spSes.textContent = `Łącznie: ${formatCzas(s.stan.czasSesjiMs)}`;
    spLicz.textContent = `Poprawne: ${l.poprawne} | Błędne: ${l.bledne} | Bez odpowiedzi: ${l.bez}`;
    bPoprz.disabled = s.stan.biezace === 0;
    bNast.disabled = s.stan.biezace === s.liczbaPytan - 1;
    bZatw.disabled = zam || o.wybrana === null;
    bZak.disabled = !s.wszystkieZamkniete;
    const otwarte = s.stan.odp.map((x, i) => (s.zamkniete(x) ? 0 : i + 1)).filter((x) => x > 0);
    podpowiedz.textContent = otwarte.length === 0
      ? "Wszystkie pytania zamknięte – możesz zakończyć quiz."
      : `„Zakończ” będzie aktywne po zamknięciu wszystkich pytań. Pozostało: ${otwarte.length} (nr ${otwarte.join(", ")}).`;
  };
  odswiez();
  return odswiez;
}

// ---------- Podsumowanie ----------
export function renderPodsumowanie(root: HTMLElement, quiz: Quiz, w: WynikSesji, powrot: () => void): void {
  root.replaceChildren();
  root.append(el("h2", `Wynik: ${w.procent}%`));
  root.append(el("p", w.zaliczony ? "Zaliczony" : "Niezaliczony", w.zaliczony ? "komunikat zaliczony" : "komunikat niezaliczony"));
  const n = w.odpowiedzi.length;
  const sumaCzasow = w.odpowiedzi.reduce((acc, x) => acc + x.czasMs, 0);
  const ul = el("ul");
  ul.append(
    el("li", `Poprawne: ${w.poprawne}`),
    el("li", `Błędne: ${w.bledne}`),
    el("li", `Bez odpowiedzi: ${w.bezOdpowiedzi}`),
    el("li", `Czas łączny: ${formatCzas(w.czasCalkowityMs)}`),
    el("li", `Średni czas na pytanie: ${formatCzas(sumaCzasow / n)}`)
  );
  root.append(ul);

  const zle = w.odpowiedzi.filter((x) => !x.poprawnie);
  root.append(el("h3", `Pytania błędne (${zle.length})`));
  const ol = el("ol");
  zle.forEach((x) => {
    const p = quiz.pytania.find((q) => q.id === x.pytanieId);
    if (!p) return;
    const li = el("li");
    li.append(
      el("strong", p.tresc),
      el("div", `Twoja odpowiedź: ${x.wybrana === null ? "brak odpowiedzi" : p.odpowiedzi[x.wybrana]}`),
      el("div", `Poprawna odpowiedź: ${p.odpowiedzi[p.poprawna]}`)
    );
    ol.append(li);
  });
  root.append(ol);
  root.append(przycisk("Powrót", powrot));
}

export function renderBlad(root: HTMLElement, bledy: string[]): void {
  root.replaceChildren();
  root.append(el("p", "Nie można uruchomić quizu – dane są niepoprawne:", "blad"));
  const ul = el("ul");
  bledy.forEach((b) => ul.append(el("li", b)));
  root.append(ul);
}

// ========== APLIKACJA ==========

function pobierz(id: string): HTMLElement {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Brak elementu #${id}`);
  return e;
}

class Aplikacja {
  private sesja: Sesja | null = null;
  private odswiez: (() => void) | null = null;
  private timer: number | undefined;
  private ostatni = 0;
  private readonly magazyn: Magazyn;

  constructor(private readonly quiz: Quiz, private readonly root: HTMLElement) {
    this.magazyn = new Magazyn(quiz);
  }

  pokazStart(): void {
    this.zatrzymaj();
    const zapis = this.magazyn.wczytajSesje();
    renderStart(this.root, this.quiz, this.magazyn.wczytajHistorie(), zapis !== null, {
      start: () => this.uruchom(Sesja.nowa(this.quiz)),
      kontynuuj: () => { if (zapis) this.uruchom(new Sesja(this.quiz, zapis)); },
    });
  }

  private uruchom(s: Sesja): void {
    this.sesja = s;
    this.zapisz();
    this.pokazPytanie();
    this.ostatni = performance.now();
    this.timer = window.setInterval(() => this.tick(), 250);
  }

  private zatrzymaj(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private zapisz(): void {
    if (this.sesja) this.magazyn.zapiszSesje(this.sesja.stan);
  }

  private tick(): void {
    const s = this.sesja;
    if (!s) return;
    const teraz = performance.now();
    const zamknieto = s.tick(teraz - this.ostatni);
    this.ostatni = teraz;
    this.zapisz();
    if (zamknieto) this.pokazPytanie();
    else this.odswiez?.();
  }

  private pokazPytanie(): void {
    const s = this.sesja;
    if (!s) return;
    this.odswiez = renderPytanie(this.root, s, {
      wybierz: (i) => { s.wybierz(i); this.zapisz(); this.odswiez?.(); },
      zatwierdz: () => { s.zatwierdz(); this.zapisz(); this.pokazPytanie(); },
      poprzednie: () => { s.idz(-1); this.zapisz(); this.pokazPytanie(); },
      nastepne: () => { s.idz(1); this.zapisz(); this.pokazPytanie(); },
      zakoncz: () => this.zakoncz(),
    });
  }

  private zakoncz(): void {
    const s = this.sesja;
    if (!s || !s.wszystkieZamkniete) return;
    this.zatrzymaj();
    const w = s.wynik();
    this.magazyn.zapiszWynik(w);
    const h = this.magazyn.wczytajHistorie();
    this.magazyn.zapiszHistorie({
      ostatniaSesja: w.data,
      najlepszyWynik: h.najlepszyWynik === null ? w.procent : Math.max(h.najlepszyWynik, w.procent),
      liczbaPodejsc: h.liczbaPodejsc + 1,
    });
    this.magazyn.usunSesje();
    this.sesja = null;
    renderPodsumowanie(this.root, this.quiz, w, () => this.pokazStart());
  }
}

const root = pobierz("widok");
const naglowek = pobierz("naglowek");
const surowe: unknown = daneQuizu;

if (isQuiz(surowe)) {
  const h1 = document.createElement("h1");
  h1.textContent = surowe.tytul;
  const opis = document.createElement("p");
  opis.textContent = surowe.opis;
  naglowek.append(h1, opis);
  new Aplikacja(surowe, root).pokazStart();
} else {
  renderBlad(root, bledyQuizu(surowe));
}
