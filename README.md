# LAGOV Portal - instrukcja uruchomienia

Portal urzędowy Government of Los Angeles County (roleplay): rejestracja firm, dokumenty ID, licencje i pozwolenia, skargi i kontakt, sprawdzanie statusu zgłoszenia oraz panel dla urzędników.

Strona działa bez Discorda. Hosting: GitHub Pages. Baza i logowanie: Supabase. Oba w darmowych planach.

## Co jest w paczce

- `index.html` - strona główna
- `business-registration.html` - rejestracja firmy
- `id-documents.html` - dokumenty ID
- `licenses-permits.html` - licencje i pozwolenia
- `contact.html` - skargi i kontakt
- `status.html` - sprawdzanie statusu po numerze zgłoszenia
- `staff.html` - panel urzędnika (logowanie)
- `css/style.css`, `js/*.js` - wygląd i działanie
- `supabase/schema.sql` - skrypt bazy danych

## Krok 1: Supabase (baza danych)

1. Wejdź na supabase.com i załóż darmowe konto (można przez GitHub).
2. Kliknij New project. Nazwa np. `lagov-portal`, ustaw hasło do bazy (zapisz je), region najlepiej Frankfurt (Central EU), plan Free.
3. Poczekaj ok. 2 minuty, aż projekt się utworzy.

## Krok 2: Skrypt SQL

1. W Supabase wejdź w SQL Editor, kliknij New query.
2. Otwórz plik `supabase/schema.sql`, skopiuj całą zawartość i wklej do edytora.
3. Kliknij Run. Powinno pokazać Success.

## Krok 3: Klucze w pliku config.js

1. W Supabase wejdź w Project Settings, a potem API (lub API Keys).
2. Skopiuj Project URL oraz klucz `anon public` (w nowszych projektach nazywa się `publishable`).
3. Otwórz plik `js/config.js` i wklej te dwie wartości w cudzysłowy.

Ważne: nigdy nie wklejaj klucza `service_role`. Klucz `anon` jest publiczny z założenia, a dane chronią zabezpieczenia (RLS) z kroku 2.

## Krok 4: Konto urzędnika

1. W Supabase wejdź w Authentication, potem Users, kliknij Add user i Create new user.
2. Wpisz e-mail i hasło, zaznacz Auto Confirm User.
3. Wejdź w SQL Editor i uruchom (podmień e-mail i nazwę):

```sql
insert into public.staff (user_id, display_name)
select id, 'Bob Black' from auth.users where email = 'twoj@email.pl'
on conflict (user_id) do update set display_name = excluded.display_name;
```

4. Kolejnych urzędników dodajesz tak samo (konto w Users plus ten sam insert z ich e-mailem).
5. Zalecane: w ustawieniach Authentication wyłącz publiczną rejestrację (opcja typu "Allow new users to sign up"), żeby nikt obcy nie zakładał kont. Nawet bez tego konto spoza tabeli `staff` nie widzi żadnych zgłoszeń.

## Krok 5: Hosting na GitHub Pages

1. Na GitHubie utwórz nowe repozytorium (publiczne, np. `lagov-portal`).
2. Wrzuć do niego wszystkie pliki z paczki (Add file, potem Upload files, przeciągnij zawartość folderu).
3. Wejdź w Settings, potem Pages. W Source wybierz Deploy from a branch, branch `main`, folder `/ (root)`, kliknij Save.
4. Po minucie strona będzie pod adresem `https://TWOJ-NICK.github.io/lagov-portal/`.

Alternatywy równie darmowe: Cloudflare Pages lub Netlify (wystarczy przeciągnąć folder).

## Krok 6: Test

1. Wejdź na stronę i złóż testowy wniosek, np. rejestrację firmy. Dostaniesz numer w stylu `LAGOV-2026-0001-A3F9`.
2. Wklej numer w Application Status i sprawdź, czy pokazuje "Oczekuje na rozpatrzenie".
3. Wejdź w Staff Login (link w stopce, adres `staff.html`), zaloguj się i zmień status oraz dodaj komentarz.
4. Odśwież Application Status. Zmiana powinna być widoczna od razu.

## Jak to działa

- Numer zgłoszenia ma losowy czteroznakowy koniec, żeby nikt nie zgadywał cudzych numerów po kolei.
- Publicznie, po wpisaniu numeru, widać tylko: rodzaj, status, daty i komentarz urzędnika. Dane z formularza widzą wyłącznie urzędnicy.
- Statusy: Oczekuje na rozpatrzenie, W trakcie rozpatrywania, Zatwierdzone, Odrzucone.

## Ograniczenia darmowego Supabase

Projekt w planie Free jest wstrzymywany po ok. 7 dniach bez żadnej aktywności. Dopóki ktoś korzysta ze strony co kilka dni, nic się nie dzieje. Jeśli jednak projekt zostanie wstrzymany, trzeba go wznowić ręcznie w panelu Supabase (przycisk Restore project). Same wejście na stronę go nie obudzi.

## Zmiany i dostosowanie

- Nazwy usług, pola formularzy i teksty edytujesz bezpośrednio w plikach `.html`.
- Kolory są na górze pliku `css/style.css` (zmienne `--navy`, `--gold`).
- Wszystkie dane w formularzach mają dotyczyć postaci (IC), nie prawdziwych osób. Informacja o tym jest na stronie.
