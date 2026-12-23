/** A window that the server opens (talking to the Banker, the Shopkeeper or the Wizard); E, Escape or walking away closes it. */
export class TalkWindow {
  open = false;

  reset(): void {
    this.open = false;
  }
}
