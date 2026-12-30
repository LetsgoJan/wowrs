import { AdventureStart } from "./adventureStart";
import { BulletSounds } from "./audio/soundEvents";
import { BulletView } from "./bullets";
import { HealthBarFader } from "./healthBar";
import { DamagePopups, XpPopup } from "./hitPopups";
import { SnapshotBuffer } from "./interpolation";
import { CoinPopups, Notice } from "./jobFeedback";
import { LevelUpPopups } from "./levelUpPopups";
import { PotionCooldown } from "./potionCooldown";
import { ProjectileView } from "./projectiles";
import { ScreenFade } from "./screenFade";
import { SpeechBubbles } from "./speechBubbles";
import { SpellUnlocks } from "./spellUnlock";
import { SwingView } from "./swings";
import { CrewBuffer } from "./crew/crewBuffer";
import { CrewSounds } from "./crew/crewSounds";
import { HiddenTick, SoloSounds } from "./solo/soloSounds";
import { SceneBuffer } from "./solo/sceneBuffer";
import { XpBarFader } from "./xpBar";
import { ZoneTitle } from "./zoneTitle";

/** Everything on the screen that moves, fades or pops up over time. */
export class Effects {
  readonly snapshots = new SnapshotBuffer();
  /** What the fight with a solo boss shows besides the balls. */
  readonly scenes = new SceneBuffer();
  readonly soloSounds = new SoloSounds();
  /** What a crew job shows besides the balls. */
  readonly crew = new CrewBuffer();
  readonly crewSounds = new CrewSounds();
  readonly hiddenTick = new HiddenTick();
  readonly bullets = new BulletView();
  readonly bulletSounds = new BulletSounds();
  readonly projectiles = new ProjectileView();
  readonly swings = new SwingView();
  readonly damagePopups = new DamagePopups();
  readonly healthBars = new HealthBarFader();
  readonly xpBars = new XpBarFader();
  readonly levelUps = new LevelUpPopups();
  readonly spellUnlocks = new SpellUnlocks();
  readonly zoneTitle = new ZoneTitle();
  readonly potionCooldown = new PotionCooldown();
  readonly notice = new Notice();
  readonly screenFade = new ScreenFade();
  readonly adventure = new AdventureStart();
  readonly coinPopups = new CoinPopups();
  readonly xpPopup = new XpPopup();
  readonly speech = new SpeechBubbles();

  /** Forgets the balls and what flies, swings or pops up around them: others come in their place. */
  clearBalls(): void {
    this.snapshots.clear();
    this.scenes.clear();
    this.soloSounds.clear();
    this.crew.clear();
    this.crewSounds.clear();
    this.bullets.clear();
    this.bulletSounds.clear();
    this.projectiles.clear();
    this.swings.clear();
    this.damagePopups.clear();
  }

  /** Forgets everything: back on the title screen. */
  clear(): void {
    this.clearBalls();
    this.healthBars.clear();
    this.xpBars.clear();
    this.levelUps.clear();
    this.spellUnlocks.clear();
    this.zoneTitle.clear();
    this.potionCooldown.clear();
    this.notice.clear();
    this.screenFade.clear();
    this.adventure.clear();
    this.coinPopups.clear();
    this.xpPopup.clear();
    this.speech.clear();
  }
}
