
## 5. Kösd össze a két eszközt

1. A számítógépen nyisd meg a Kábelnaplót, szükség esetén importáld a mentést.
2. Kattints a **JSON-szinkron** gombra.
3. Add meg a privát repositoryt (például `felhasznalonev/kabelnaplo-data`)
   és a fine-grained tokent.
4. Kapcsolódj, és várd meg a „Szinkronizálva” állapotot.
5. A telefonon nyisd meg ugyanazt a GitHub Pages címet, és add meg ugyanazt
   a privát repositoryt és a hozzá tartozó tokent. A JSON letöltődik.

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
