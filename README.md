# Kábelnapló

Egyszerű, magyar nyelvű kábelhúzási nyilvántartás. Nincs szükség szerverre,
adatbázisra, csomagtelepítésre vagy buildelésre.

## Használat

Nyisd meg az `index.html` fájlt böngészőben. Az **Új kábel** gombbal
nyomvonalszakaszonként rögzítheted a kábeleket. Az összetartozó szakaszok
azonos áramkör-azonosítót kapjanak (pl. A06); az egyedi kábelazonosító
automatikusan generálódik, ha üresen hagyod (pl. A06-01).
A **Mentés és következő** gomb az előző kábel célpontját teszi a következő
kábel kiindulópontjává. Ez adatbeviteli segítség, nem bekötési utasítás.

A kategóriák külön színnel jelennek meg. A sorok szerkeszthetők, másolhatók,
törölhetők; állapotuk közvetlenül a táblázatban módosítható.
Az áramkör- és anyagösszesítő automatikusan készül a megadott sorokból.

Az alkalmazás üres listával indul. A mintasorok opcionálisan tölthetők be,
és nem minősülnek méretezett villamos tervnek.

## GitHub Pages

1. Hozz létre egy repositoryt GitHubon (pl. `kabelnaplo`).
2. Töltsd fel az `index.html` és a `README.md` fájlt a repository gyökerébe.
3. A repository **Settings → Pages** részében válaszd a **Deploy from a branch**
   forrást, majd a `main` ágat és a `/ (root)` mappát. Mentsd.
4. A GitHub Pages által megadott címen megnyitható az alkalmazás.

## Adatok és mentés

- A sorok automatikusan a böngésző localStorage tárhelyére kerülnek.
- A GitHub Pages csak az alkalmazás kódját szolgálja ki; a beírt adatok
  nem kerülnek automatikusan a GitHubra vagy más eszközök böngészőjébe.
- A JSON-export teljes mentés. Importáláskor a meglévő lista lecserélődik.
- A pontos útvonalak és épületen belüli helyek megosztása előtt mérlegeld,
  hogy a mentési fájl nyilvános repositoryba kerülne-e.
- A CSV export pontosvesszős, UTF-8 BOM-os, táblázatkezelőben megnyitható.
- A böngészőadatok törlése elveszítheti a helyi adatokat: rendszeresen
  exportálj JSON biztonsági mentést.

## Fontos

Ez nyilvántartó eszköz, nem villamos tervezőprogram. A kábeltípus,
keresztmetszet, védőcső, áramkörök és védelmek helyességét a villanyszerelő
ellenőrizze. A védőcső-összesítés a tervezett kábelhossz alapján becsül.
