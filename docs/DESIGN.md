# Gamespecificatie

## Wereld en weergave
- Top-down camera, zoals agar.io.
- De camera volgt altijd de speler.
- Elk personage is een bal met een straal van 5.
- De wereld is 2000 x 2000. Een bal kan niet over de rand: hij blijft ertegen staan.
- De server rekent met 20 ticks per seconde (50 ms per tick).

## Elementen (7 soorten personages)
| Toets | Element | Kleur |
|---|---|---|
| 1 | vuur | rood |
| 2 | lava | donkerrood |
| 3 | aarde | bruin |
| 4 | natuur | groen |
| 5 | ijs | lichtblauw |
| 6 | water | blauw |
| 7 | stoom | grijs |

## Speler of NPC
- Rand van de bal: zwart = speler, grijs = NPC.

## Start van het spel
1. De speler ziet een scherm waarin hij zijn naam invult.
2. Na klikken op Start verschijnt hij in de wereld.
3. Hij start met een willekeurig element op een willekeurige positie.

## Namen
- Een naam mag niet leeg zijn (spaties aan begin en eind tellen niet mee).
- Een naam is maximaal 16 tekens.
- Dubbele namen zijn niet toegestaan.

## Besturing
- Bewegen met W, A, S, D.
- Beweegsnelheid is vast: 200 eenheden per seconde. Diagonaal is even snel als recht.
- Element wisselen met de toetsen 1 t/m 7.

## Open vragen (nog niet beslist, niet zelf invullen)
- Doen elementen iets anders dan de kleur? Zo ja, wat?
- Wat doen NPC's? Hoeveel zijn er en hoe bewegen ze?
- Botsen ballen met elkaar?
- Is de controle op dubbele namen hoofdlettergevoelig? (Nu wel: "Jan" en "jan" mogen allebei.)
