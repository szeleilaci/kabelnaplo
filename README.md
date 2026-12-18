# Kábelnapló – egyszerű GitHub JSON-szinkron

Nem kell adatbázis, Supabase, szerver vagy külön tárhelyszolgáltatás.
A meglévő GitHub Pages alkalmazás egy második, PRIVÁT repository
`kabelnaplo.json` fájlját olvassa és frissíti. A kód és az adatok elválnak.

## 1. Mentsd el az eddigi adatokat

A korábbi programban: **Exportálás → JSON – teljes mentés**.
Az új verzió ugyanazt a helyi adatformátumot használja, ezért ugyanazon a
böngészőn és webcímen a meglévő soroknak meg kell maradniuk. Másik címen
importálhatod a korábbi JSON-t.

## 2. Hozz létre egy külön adattároló repositoryt

A GitHubon hozz létre például `kabelnaplo-data` nevű repositoryt.
- **Private** láthatóság.
- Jelöld be az **Add a README file** lehetőséget az első commit és az
  alapértelmezett ág létrehozásához.
- Nem kell kézzel létrehozni a JSON-fájlt; a program az első szinkronnál
  elkészíti. Az adattárolóban nem kell bekapcsolni GitHub Pages-t.

A repositoryt hagyd priváton. A program csatlakozáskor és szinkron előtt
ellenőrzi a láthatóságát, és nem ír nyilvános repositoryba. Egy már feltöltött
fájl nyilvánossá válhat, ha később magad nyilvánosra állítod a repositoryt.

## 3. Egy szűk jogosultságú GitHub-token

Nyisd meg:
https://github.com/settings/personal-access-tokens/new

1. **Token name**: Kábelnapló.
2. **Expiration**: válassz lejáratot (például 90 nap).
3. **Resource owner**: a saját fiókod.
4. **Repository access → Only select repositories**: kizárólag a
   `kabelnaplo-data` repositoryt válaszd ki. Nem kell hozzáférést adni
   az alkalmazás nyilvános GitHub Pages repositoryjához.
5. A **Repository permissions** részben: **Contents → Read and write**.
   A Metadata alapértelmezett Read-only jogosultsága elegendő.
   Más jogosultságot ne adj.
6. Generáld a fine-grained tokent (`github_pat_…`).

A token jelszóval egyenértékű az adott repositoryra. Soha ne küldd el
üzenetben, ne írd a forráskódba, ne tedd a GitHub-repositoryba.
A program csak a GitHub hivatalos API-jának küldi el. Használhatod a tokent
mindkét saját eszközödön, vagy külön tokent generálhatsz eszközönként.

Dokumentáció: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens

## 4. Frissítsd a GitHub Pages programot

A ZIP tartalmát bontsd ki, és töltsd fel a korábbi **program** repositoryjának
gyökerébe. Cseréld a régi `index.html`, `sw.js`, manifest és ikon fájlokat.
Az új szinkronkód a `sync-json-v3.js`. Ha már feltöltötted a Supabase-os
verziót, annak `config.js`, `setup.sql`, `sync.js` fájljaira itt nincs szükség.
A hozzájuk tartozó régi fájlokat eltávolíthatod a repositoryból.

Új Pages-beállításnál: **Settings → Pages → Deploy from a branch**
→ `main` → `/ (root)`.

A frissítés befejezése után nyisd meg a korábbi címet. Ha az előző, offline
gyorsítótárazott változat jelenik meg, online zárd be és nyisd meg újra,
vagy frissítsd az oldalt, hogy az új service worker települjön. Ne töröld a
böngésző adatait mentés nélkül.

## 5. Kösd össze a két eszközt

1. A számítógépen nyisd meg a Kábelnaplót, szükség esetén importáld a mentést.
2. Kattints a **JSON-szinkron** gombra.
3. Add meg a privát repositoryt (például `felhasznalonev/kabelnaplo-data`)
   és a fine-grained tokent.
4. Kapcsolódj, és várd meg a „Szinkronizálva” állapotot.
5. A telefonon nyisd meg ugyanazt a GitHub Pages címet, és add meg ugyanazt
   a privát repositoryt és a hozzá tartozó tokent. A JSON letöltődik.

A token alapértelmezésben csak a böngészőlap munkamenetében marad.
Saját, képernyőzárral védett eszközödön opcionálisan bejelölheted a
megjegyzést, így új megnyitáskor is automatikusan szinkronizál. Ekkor a token
a böngésző helyi tárhelyén marad, és az azonos webes eredetről futó kód
hozzáférhet; ezt a kockázatot szűk jogosultsággal, lejárattal és külön
adattárolóval csökkentjük. Más eszközön ne jelöld be. A token lejártakor
csatlakozz új tokennel; az adatok megmaradnak.

## 6. Működés és biztonsági mentés

- A változás először mindig helyben mentődik. A GitHub-fájl az alkalmazás
  megnyitásakor, módosítás után rövid késleltetéssel, illetve nyitott,
  látható oldalon kb. 20 másodpercenként frissül. Változatlan tartalomnál
  nincs új commit.
- Internetkimaradáskor a helyi változások megmaradnak, újra kapcsolódáskor
  a program megkísérli a szinkront. Bezárt böngészőben nem fut háttérben.
- Az első online megnyitás után a service worker megkísérli az alkalmazás
  fájljainak gyorsítótárazását. A mobil böngészőből kezdőképernyőre tehető;
  indulás előtt próbáld ki repülőgépes módban.
- A különböző sorok és különböző mezők változásai automatikusan egyesülnek.
  Ugyanazon mező ütközésekor választást kér a program; a vitás helyi és
  felhőbeli változat exportálható. Párhuzamos írás esetén a GitHub SHA
  verzióazonosítója segít megakadályozni a felülírást.
- A privát repositoryban a `kabelnaplo.json` fájl History nézetében
  megmaradnak a korábbi commitok, amelyekből visszaállíthatod az adatokat.
- Érvénytelen JSON, váratlan fájltörlés, lejárt token vagy hozzáférési hiba
  esetén a program nem írja felül automatikusan a távoli fájlt.
- A JSON-export továbbra is rendelkezésre áll, rendszeresen készíts
  független mentést is. A repository törlése, böngészőadatok törlése vagy
  szinkron előtti készülékhiba esetén nem garantálható minden adat megőrzése.
- A fiókról leválasztás a távoli fájlt és a helyi kábelnaplót nem törli.

A fájl nem tartalmazza a GitHub-tokent: csak a kábelnapló sorait.

## Fejlesztői teszt

`node tests/sync.test.cjs` (Node.js 20+): szimulált GitHub API-val tesztelt
feltöltés, letöltés, offline mentés, ütközések, SHA-konfliktus, érvénytelen
JSON, nyilvános repository tiltása és lejárt token kezelése. Valódi GitHub
repositoryn és fizikai mobiltelefonon is végezz próbaszinkront egy mintasorral.

Ez az alkalmazás kábelnyilvántartás, nem villamos tervezőprogram.
