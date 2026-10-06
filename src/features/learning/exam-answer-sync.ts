import type { ExamAnswer } from "@/types/learning";

/** Saves are serialized; an obsolete queued value must never overwrite a newer answer. */
export class ExamAnswerSync {
  private pending = new Map<string, ExamAnswer>();
  private sequence = new Map<string, number>();
  private queue: Promise<void> = Promise.resolve();
  private closed = false;
  constructor(
    private save: (answer: ExamAnswer) => Promise<unknown>,
    private changed: (pending: boolean) => void,
    private failed: (error: unknown) => void,
  ) {}
  activate() {
    this.closed = false;
  }
  seed(answers: ExamAnswer[]) {
    for (const answer of answers)
      this.sequence.set(
        answer.questionId,
        Math.max(
          this.sequence.get(answer.questionId) ?? 0,
          answer.clientSequence ?? 0,
        ),
      );
  }
  enqueue(answer: ExamAnswer) {
    const next = {
      ...answer,
      clientSequence: (this.sequence.get(answer.questionId) ?? 0) + 1,
    };
    this.remember(next);
    return next;
  }
  remember(answer: ExamAnswer) {
    if (this.closed) return;
    this.seed([answer]);
    this.pending.set(answer.questionId, answer);
    this.changed(true);
  }
  flush() {
    if (this.closed || !this.pending.size) return this.queue;
    const batch = [...this.pending.values()];
    this.queue = this.queue.then(async () => {
      for (const answer of batch) {
        if (this.closed) break;
        if (this.pending.get(answer.questionId) !== answer) continue;
        try {
          await this.save(answer);
          if (this.pending.get(answer.questionId) === answer)
            this.pending.delete(answer.questionId);
        } catch (error) {
          if (!this.closed) this.failed(error);
        }
      }
      if (!this.closed) this.changed(this.pending.size > 0);
    });
    return this.queue;
  }
  seal() {
    this.closed = true;
    this.pending.clear();
    this.changed(false);
  }
  dispose() {
    this.closed = true;
    this.pending.clear();
  }
}
