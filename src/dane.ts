export interface Pytanie {
  id: number;
  tresc: string;
  odpowiedzi: string[];
  poprawna: number; // indeks poprawnej odpowiedzi
  kategoria?: string;
}

export interface Ustawienia {
  losujPytania: boolean;
  losujOdpowiedzi: boolean;
  limitCzasuSek?: number;
  progZaliczenia: number; // w procentach
}

export interface Quiz {
  id: string;
  tytul: string;
  opis: string;
  ustawienia: Ustawienia;
  pytania: Pytanie[];
}

/** Stan jednego pytania w sesji. `wybrana` to oryginalny indeks odpowiedzi. */
export interface OdpowiedzSesji {
  wybrana: number | null;
  zatwierdzona: boolean;
  bezOdpowiedzi: boolean; // upłynął limit czasu
  czasMs: number;
}

export interface StanSesji {
  quizId: string;
  kolejnosc: number[];        // indeksy pytań w kolejności wyświetlania
  kolejnoscOdp: number[][];   // dla każdej pozycji: kolejność indeksów odpowiedzi
  biezace: number;
  odp: OdpowiedzSesji[];
  czasSesjiMs: number;
  rozpoczeto: string;
  powtorka?: boolean; // sesja „Powtórz błędne” (nie wlicza się do historii)
}

export interface WynikPytania {
  pytanieId: number;
  wybrana: number | null;
  poprawnie: boolean;
  czasMs: number;
}

export interface WynikSesji {
  data: string;
  procent: number;
  zaliczony: boolean;
  poprawne: number;
  bledne: number;
  bezOdpowiedzi: number;
  czasCalkowityMs: number;
  odpowiedzi: WynikPytania[];
}

export interface Historia {
  ostatniaSesja: string | null;
  najlepszyWynik: number | null;
  liczbaPodejsc: number;
}

// ========== WALIDACJA ==========

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function bladPytania(p: unknown): string | null {
  if (!isObj(p)) return "to nie jest obiekt";
  if (typeof p.id !== "number") return 'brak liczbowego pola "id"';
  if (typeof p.tresc !== "string" || p.tresc.trim() === "") return 'brak pola "tresc"';
  if (!Array.isArray(p.odpowiedzi) || p.odpowiedzi.length < 2) {
    return '"odpowiedzi" musi być tablicą min. 2 tekstów';
  }
  const odp: unknown[] = p.odpowiedzi;
  if (!odp.every((o) => typeof o === "string")) return 'wszystkie "odpowiedzi" muszą być tekstami';
  if (
    typeof p.poprawna !== "number" ||
    !Number.isInteger(p.poprawna) ||
    p.poprawna < 0 ||
    p.poprawna >= odp.length
  ) {
    return 'pole "poprawna" musi być indeksem istniejącej odpowiedzi';
  }
  if (p.kategoria !== undefined && typeof p.kategoria !== "string") {
    return '"kategoria" musi być tekstem';
  }
  return null;
}

/** Zwraca listę czytelnych błędów (pusta = dane poprawne). */
export function bledyQuizu(x: unknown): string[] {
  if (!isObj(x)) return ["Plik nie zawiera obiektu quizu."];
  const b: string[] = [];
  if (typeof x.id !== "string" || x.id.trim() === "") b.push('Brak pola "id" (tekst).');
  if (typeof x.tytul !== "string" || x.tytul.trim() === "") b.push('Brak pola "tytul" (tekst).');
  if (typeof x.opis !== "string") b.push('Brak pola "opis" (tekst).');
  const u = x.ustawienia;
  if (!isObj(u)) {
    b.push('Brak obiektu "ustawienia".');
  } else {
    if (typeof u.losujPytania !== "boolean") b.push('"ustawienia.losujPytania" musi być true/false.');
    if (typeof u.losujOdpowiedzi !== "boolean") b.push('"ustawienia.losujOdpowiedzi" musi być true/false.');
    if (
      u.limitCzasuSek !== undefined &&
      (typeof u.limitCzasuSek !== "number" || Number.isNaN(u.limitCzasuSek) || u.limitCzasuSek <= 0)
    ) {
      b.push('"ustawienia.limitCzasuSek" musi być liczbą dodatnią.');
    }
    if (
      typeof u.progZaliczenia !== "number" ||
      Number.isNaN(u.progZaliczenia) ||
      u.progZaliczenia < 0 ||
      u.progZaliczenia > 100
    ) {
      b.push('"ustawienia.progZaliczenia" musi być liczbą 0–100.');
    }
  }
  if (!Array.isArray(x.pytania)) {
    b.push('Brak tablicy "pytania".');
  } else {
    const pyt: unknown[] = x.pytania;
    if (pyt.length < 20) b.push(`Quiz musi mieć min. 20 pytań (jest ${pyt.length}).`);
    pyt.forEach((p, i) => {
      const e = bladPytania(p);
      if (e) b.push(`Pytanie nr ${i + 1}: ${e}.`);
    });
  }
  return b;
}

export function isQuiz(x: unknown): x is Quiz {
  return bledyQuizu(x).length === 0;
}

export function isStanSesji(x: unknown, quiz: Quiz): x is StanSesji {
  if (!isObj(x) || x.quizId !== quiz.id) return false;
  const n = quiz.pytania.length;
  if (!Array.isArray(x.kolejnosc) || x.kolejnosc.length < 1 || x.kolejnosc.length > n) return false;
  const kol: unknown[] = x.kolejnosc;
  const k = kol.length;
  if (!kol.every((i) => typeof i === "number" && Number.isInteger(i) && i >= 0 && i < n)) return false;
  if (!Array.isArray(x.kolejnoscOdp) || x.kolejnoscOdp.length !== k) return false;
  if (!Array.isArray(x.odp) || x.odp.length !== k) return false;
  if (typeof x.biezace !== "number" || !Number.isInteger(x.biezace) || x.biezace < 0 || x.biezace >= k) {
    return false;
  }
  if (typeof x.czasSesjiMs !== "number" || typeof x.rozpoczeto !== "string") return false;
  const odp: unknown[] = x.odp;
  return odp.every(
    (o) =>
      isObj(o) &&
      (o.wybrana === null || typeof o.wybrana === "number") &&
      typeof o.zatwierdzona === "boolean" &&
      typeof o.bezOdpowiedzi === "boolean" &&
      typeof o.czasMs === "number"
  );
}

export function isWynikSesji(x: unknown): x is WynikSesji {
  return (
    isObj(x) &&
    typeof x.procent === "number" &&
    typeof x.zaliczony === "boolean" &&
    typeof x.data === "string" &&
    Array.isArray(x.odpowiedzi)
  );
}

export function isHistoria(x: unknown): x is Historia {
  return (
    isObj(x) &&
    typeof x.liczbaPodejsc === "number" &&
    (x.ostatniaSesja === null || typeof x.ostatniaSesja === "string") &&
    (x.najlepszyWynik === null || typeof x.najlepszyWynik === "number")
  );
}

// ========== LOCALSTORAGE ==========

export class Magazyn {
  constructor(private readonly quiz: Quiz) {}

  private klucz(typ: string): string {
    return `quiz:${this.quiz.id}:${typ}`;
  }

  private czytaj(typ: string): unknown {
    try {
      const s = localStorage.getItem(this.klucz(typ));
      if (s === null) return null;
      const v: unknown = JSON.parse(s);
      return v;
    } catch {
      return null;
    }
  }

  private pisz(typ: string, v: unknown): void {
    try {
      localStorage.setItem(this.klucz(typ), JSON.stringify(v));
    } catch {
      /* brak miejsca / tryb prywatny – pomijamy */
    }
  }

  wczytajSesje(): StanSesji | null {
    const v = this.czytaj("sesja");
    return isStanSesji(v, this.quiz) ? v : null;
  }
  zapiszSesje(s: StanSesji): void {
    this.pisz("sesja", s);
  }
  usunSesje(): void {
    try {
      localStorage.removeItem(this.klucz("sesja"));
    } catch {
      /* pomijamy */
    }
  }

  wczytajWynik(): WynikSesji | null {
    const v = this.czytaj("wynik");
    return isWynikSesji(v) ? v : null;
  }
  zapiszWynik(w: WynikSesji): void {
    this.pisz("wynik", w);
  }

  wczytajHistorie(): Historia {
    const v = this.czytaj("historia");
    return isHistoria(v) ? v : { ostatniaSesja: null, najlepszyWynik: null, liczbaPodejsc: 0 };
  }
  zapiszHistorie(h: Historia): void {
    this.pisz("historia", h);
  }
}