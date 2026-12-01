/**
 * OSOBA 2 – LOGIKA: losowanie, nawigacja, timer, limit czasu, rejestr wyników.
 */
import { Quiz, Pytanie, StanSesji, OdpowiedzSesji, WynikSesji } from "./dane";

export function tasuj<T>(t: readonly T[]): T[] {
  const a = [...t];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const zakres = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Opcje startu quizu (ekran startowy / powtórka błędnych). */
export interface OpcjeStartu {
  losujPytania: boolean;
  losujOdpowiedzi: boolean;
  kategorie: string[] | null; // null = wszystkie kategorie
  tylkoId?: number[];         // tylko wybrane pytania (powtórka błędnych)
  powtorka?: boolean;
}

export function domyslneOpcje(quiz: Quiz): OpcjeStartu {
  return {
    losujPytania: quiz.ustawienia.losujPytania,
    losujOdpowiedzi: quiz.ustawienia.losujOdpowiedzi,
    kategorie: null,
  };
}

export class Sesja {
  constructor(readonly quiz: Quiz, readonly stan: StanSesji) {}

  static nowa(quiz: Quiz, opcje: OpcjeStartu): Sesja {
    const idx = zakres(quiz.pytania.length).filter((i) => {
      const p = quiz.pytania[i];
      if (opcje.tylkoId) return opcje.tylkoId.includes(p.id);
      if (opcje.kategorie === null) return true;
      return p.kategoria !== undefined && opcje.kategorie.includes(p.kategoria);
    });
    const kolejnosc = opcje.losujPytania ? tasuj(idx) : idx;
    const kolejnoscOdp = kolejnosc.map((q) => {
      const o = zakres(quiz.pytania[q].odpowiedzi.length);
      return opcje.losujOdpowiedzi ? tasuj(o) : o;
    });
    const odp = kolejnosc.map(
      (): OdpowiedzSesji => ({
        wybrana: null,
        zatwierdzona: false,
        bezOdpowiedzi: false,
        czasMs: 0,
      })
    );
    return new Sesja(quiz, {
      quizId: quiz.id,
      kolejnosc,
      kolejnoscOdp,
      biezace: 0,
      odp,
      czasSesjiMs: 0,
      rozpoczeto: new Date().toISOString(),
      powtorka: opcje.powtorka,
    });
  }

  get liczbaPytan(): number {
    return this.stan.odp.length;
  }
  get pytanie(): Pytanie {
    return this.quiz.pytania[this.stan.kolejnosc[this.stan.biezace]];
  }
  get odp(): OdpowiedzSesji {
    return this.stan.odp[this.stan.biezace];
  }

  zamkniete(o: OdpowiedzSesji): boolean {
    return o.zatwierdzona || o.bezOdpowiedzi;
  }
  get wszystkieZamkniete(): boolean {
    return this.stan.odp.every((o) => this.zamkniete(o));
  }

  get limitMs(): number | null {
    const l = this.quiz.ustawienia.limitCzasuSek;
    return l === undefined || l === null ? null : l * 1000;
  }

  /** Odlicza czas tylko dla wyświetlanego, niezamkniętego pytania. Zwraca true, gdy limit właśnie upłynął. */
  tick(ms: number): boolean {
    this.stan.czasSesjiMs += ms;
    const o = this.odp;
    if (this.zamkniete(o)) return false;
    o.czasMs += ms;
    const l = this.limitMs;
    if (l !== null && o.czasMs >= l) {
      o.czasMs = l;
      o.bezOdpowiedzi = true; // liczone jako błędne
      return true;
    }
    return false;
  }

  wybierz(orig: number): void {
    if (!this.zamkniete(this.odp)) this.odp.wybrana = orig;
  }

  zatwierdz(): void {
    const o = this.odp;
    if (this.zamkniete(o) || o.wybrana === null) return;
    o.zatwierdzona = true;
  }

  idz(delta: number): void {
    const n = this.stan.biezace + delta;
    if (n >= 0 && n < this.liczbaPytan) this.stan.biezace = n;
  }

  liczniki(): { poprawne: number; bledne: number; bez: number } {
    let poprawne = 0,
      bledne = 0,
      bez = 0;
    this.stan.odp.forEach((o, i) => {
      const p = this.quiz.pytania[this.stan.kolejnosc[i]];
      if (o.bezOdpowiedzi) bez++;
      else if (o.zatwierdzona) (o.wybrana === p.poprawna ? poprawne++ : bledne++);
    });
    return { poprawne, bledne, bez };
  }

  wynik(): WynikSesji {
    const l = this.liczniki();
    const n = this.liczbaPytan;
    const procent = n === 0 ? 0 : Math.round((l.poprawne / n) * 1000) / 10;
    return {
      data: new Date().toISOString(),
      procent,
      zaliczony: procent >= this.quiz.ustawienia.progZaliczenia,
      poprawne: l.poprawne,
      bledne: l.bledne,
      bezOdpowiedzi: l.bez,
      czasCalkowityMs: this.stan.czasSesjiMs,
      odpowiedzi: this.stan.odp.map((o, i) => {
        const p = this.quiz.pytania[this.stan.kolejnosc[i]];
        return {
          pytanieId: p.id,
          wybrana: o.zatwierdzona ? o.wybrana : null,
          poprawnie: o.zatwierdzona && o.wybrana === p.poprawna,
          czasMs: o.czasMs,
        };
      }),
    };
  }
}