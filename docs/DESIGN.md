# Gamespecificatie

## Wereld en weergave
- Top-down camera, zoals agar.io.
- De camera volgt altijd de speler.
- Elk personage is een bal met een straal van 10.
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

## NPC's
| NPC | Max health | Element | Aantal bij start |
|---|---|---|---|
| Goblin | 50 | aarde | 10 |

- NPC's spawnen bij de start van de server op willekeurige plekken, maar nooit binnen
  een straal van 200 van het midden van de wereld.
- NPC's staan (voorlopig) stil.

## Start van het spel
1. De speler ziet een scherm waarin hij zijn naam invult.
2. Na klikken op Start verschijnt hij in de wereld.
3. Hij start met een willekeurig element, altijd in het midden van de wereld.

## Namen
- Een naam mag niet leeg zijn (spaties aan begin en eind tellen niet mee).
- Een naam is maximaal 16 tekens.
- NPC-namen (zie NPC's) zijn verboden als spelersnaam, ook met andere hoofdletters
  ("goblin" en "GOBLIN" mogen dus ook niet).
- Dubbele namen zijn niet toegestaan. De controle is hoofdlettergevoelig: "Jan" en "jan" mogen allebei.

## Health
- Elke bal heeft health en een maximale health. Je start met volle health.
- De maximale health is standaard 100. Later gaat die afhangen van onder andere level.
- Health 0: de speler gaat dood, verdwijnt uit de wereld en keert terug naar het startscherm
  met de melding dat hij dood is. Hij mag meteen opnieuw starten, ook met dezelfde naam.
- Regeneratie: na 3 seconden zonder schade komt er geleidelijk 5% van de maximale health
  per seconde bij, tot het maximum. Nieuwe schade start de 3 seconden opnieuw.
- Healthbar: onder de bal. Staat de health 3 seconden op het maximum, dan vervaagt de balk
  in 0,5 seconde en is daarna onzichtbaar. Zodra de health onder het maximum komt, is hij
  meteen weer zichtbaar.
- Testfunctie: met U doe je 20 schade op jezelf. Dit werkt niet als de server draait
  met NODE_ENV=production.

## Interface
- Elementbalk: midden onderin het scherm staan de 7 elementen als ballen met een straal
  van 50, in hun eigen kleur en met hun toetsnummer erin. Ze hebben een witte rand; het
  actieve element heeft een bredere witte rand. Om de witte rand zit een dunne zwarte rand.

## Besturing
- Bewegen met W, A, S, D.
- Beweegsnelheid is vast: 200 eenheden per seconde. Diagonaal is even snel als recht.
- Element wisselen met de toetsen 1 t/m 7.

## Open vragen (nog niet beslist, niet zelf invullen)
- Doen elementen iets anders dan de kleur? Zo ja, wat?
- Wat doen NPC's? Bewegen ze, en zo ja hoe?
- Komen NPC's terug (respawn) als ze doodgaan? Zo ja, waar en na hoe lang?
- Botsen ballen met elkaar?
