# Gamespecificatie
De tekst is Nederlands; alle namen in het spel en in de code zijn Engels.

## Wereld en weergave
- Top-down camera, zoals agar.io.
- De camera volgt altijd de speler.
- Elk personage is een bal met een straal van 10.
- De wereld is 2000 x 2000. Een bal kan niet over de rand: hij blijft ertegen staan.
- De server rekent met 20 ticks per seconde (50 ms per tick).

## Elementen (7 soorten personages)
| Toets | Element | Kleur |
|---|---|---|
| 1 | fire | rood |
| 2 | lava | donkerrood |
| 3 | earth | bruin |
| 4 | nature | groen |
| 5 | ice | lichtblauw |
| 6 | water | blauw |
| 7 | steam | grijs |

## Speler of NPC
- Rand van de bal: zwart = speler, grijs = NPC.

## NPC's
| NPC | Max health | Health regen | Armour | Attack | Element (level) | Total level | Aantal bij start |
|---|---|---|---|---|---|---|---|
| Goblin | 50 | 5% | 0 | 5 | earth (1), overige elementen 0 | 1 | 10 |

- Alle NPC's hebben standaard 5% health regen.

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
- Dubbele namen zijn niet toegestaan. De controle is hoofdlettergevoelig: "Alice" en "alice" mogen allebei.

## Stats
Iedere bal (speler en NPC) heeft:
- **Max health** en **current health**
- **Health regen**: percentage van de max health dat er per seconde bijkomt (zie Health)
- **Armour**
- **Attack**
- **Actief element**
- **Element level** voor elk van de 7 elementen
- **Total level**: de som van alle element levels

Standaardwaarden voor spelers: max health 100, health regen 5%, armour 0, attack 10,
elk element level 1 (dus total level 7). NPC-waarden staan bij NPC's.
Armour en attack doen voorlopig nog niets; ze worden alleen getoond.

## Health
- Elke bal heeft health en een maximale health. Je start met volle health.
- De maximale health is standaard 100. Later gaat die afhangen van onder andere level.
- Health 0: de speler gaat dood, verdwijnt uit de wereld en keert terug naar het startscherm
  met de melding "You died.". Hij mag meteen opnieuw starten, ook met dezelfde naam.
- Regeneratie: na 3 seconden zonder schade komt er geleidelijk het health regen-percentage
  (standaard 5%) van de maximale health per seconde bij, tot het maximum. Nieuwe schade start de 3 seconden opnieuw.
- Healthbar: onder de bal. Staat de health 3 seconden op het maximum, dan vervaagt de balk
  in 0,5 seconde en is daarna onzichtbaar. Zodra de health onder het maximum komt, is hij
  meteen weer zichtbaar.
- Testfunctie: met U doe je 20 schade op jezelf. Dit werkt niet als de server draait
  met NODE_ENV=production.

## Interface
- Elementbalk: midden onderin het scherm staan de 7 elementen als ballen met een straal
  van 50, in hun eigen kleur en met hun toetsnummer erin. Ze hebben een witte rand; het
  actieve element heeft een bredere witte rand. Om de witte rand zit een dunne zwarte rand.

- Statspaneel: linksboven, op een donkere half doorzichtige achtergrond. Van boven naar onder:
  1. Healthbar met de exacte waarde in het zwart erin, bv. "50/100" (current naar boven afgerond).
  2. Health regen in het groen, in exacte HP per seconde (bv. "+2.5 HP/s").
  3. Armour in het blauw.
  4. Attack in het rood.
  5. Actief element in de kleur van het element, met het element level erachter, bv. "Water (1)".
  6. Total level in het wit.

## Besturing
- Bewegen met W, A, S, D.
- Beweegsnelheid is vast: 200 eenheden per seconde. Diagonaal is even snel als recht.
- Element wisselen met de toetsen 1 t/m 7.

## Open vragen (nog niet beslist, niet zelf invullen)
- Doen elementen iets anders dan de kleur? Zo ja, wat?
- Wat doen NPC's? Bewegen ze, en zo ja hoe?
- Komen NPC's terug (respawn) als ze doodgaan? Zo ja, waar en na hoe lang?
- Botsen ballen met elkaar?
