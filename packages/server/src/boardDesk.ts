import type { BoardReply, BoardRequest } from "@prymoris/shared";
import type { Board, BoardMember } from "./board";

/**
 * Answers the messages about the dev board (see Dev board in docs/DESIGN.md), and keeps who looks at
 * which item: they see a new comment right away. The list stays as it is until it is asked again, so
 * nothing moves away under the mouse.
 */
export class BoardDesk {
  private board: Board;
  private memberOf: (id: string) => BoardMember | null;
  private send: (id: string, reply: BoardReply) => void;
  /** The item each connection looks at. */
  private looking = new Map<string, number>();

  constructor(board: Board, memberOf: (id: string) => BoardMember | null, send: (id: string, reply: BoardReply) => void) {
    this.board = board;
    this.memberOf = memberOf;
    this.send = send;
  }

  handle(id: string, msg: BoardRequest): void {
    const member = this.memberOf(id);
    if (!member) return;
    // Votes given before count for the level of now, also before the next save.
    if (!member.guest) this.board.setLevel(member.name, member.totalLevel);
    switch (msg.type) {
      case "boardClose":
        this.looking.delete(id);
        break;
      case "boardList":
        this.looking.delete(id);
        this.send(id, this.board.list(member, msg.tab, msg.sort, msg.page));
        break;
      case "boardOpen":
        this.show(id, member, msg.item);
        break;
      case "boardVote":
        this.send(id, this.board.vote(member, msg.item, msg.vote));
        break;
      case "boardPost": {
        const reply = this.board.post(member, msg.tab, msg.title, msg.text);
        this.send(id, reply);
        if (reply.type === "boardDone") this.show(id, member, reply.item);
        break;
      }
      case "boardEdit": {
        const reply = this.board.edit(member, msg.item, msg.title, msg.text);
        this.send(id, reply);
        if (reply.type === "boardDone") this.refresh(msg.item);
        break;
      }
      case "boardComment": {
        const reply = this.board.comment(member, msg.item, msg.text);
        this.send(id, reply);
        if (reply.type === "boardDone") this.refresh(msg.item);
        break;
      }
      case "boardDelete":
        if (!this.board.deleteItem(member, msg.item)) break;
        this.send(id, { type: "boardGone", item: msg.item });
        this.looking.delete(id);
        this.refresh(msg.item);
        break;
      case "boardImplemented":
        if (this.board.setImplemented(member, msg.item, msg.implemented)) this.refresh(msg.item);
        break;
      case "boardDeleteComment": {
        const item = this.board.deleteComment(member, msg.comment);
        if (item !== null) this.refresh(item);
        break;
      }
    }
  }

  /** A connection closed. */
  leave(id: string): void {
    this.looking.delete(id);
  }

  private show(id: string, member: BoardMember, item: number): void {
    const reply = this.board.item(member, item);
    if (reply.type === "boardItem") this.looking.set(id, item);
    else this.looking.delete(id);
    this.send(id, reply);
  }

  /** Everybody who looks at this item sees what changed. */
  refresh(item: number): void {
    for (const [id, looksAt] of [...this.looking]) {
      const member = looksAt === item ? this.memberOf(id) : null;
      if (member) this.show(id, member, item);
    }
  }
}
