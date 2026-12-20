type SaveBody = (body: string) => Promise<void>;

export class LatestSaveQueue {
  private latestBody = '';
  private requestedVersion = 0;
  private savedVersion = 0;
  private cancelled = false;
  private inFlight: Promise<void> | null = null;

  constructor(private readonly saveBody: SaveBody) {}

  enqueue(body: string) {
    this.latestBody = body;
    this.requestedVersion += 1;
    this.cancelled = false;
  }

  async flush(): Promise<void> {
    while (!this.cancelled && this.savedVersion < this.requestedVersion) {
      if (this.inFlight) {
        await this.inFlight;
        continue;
      }

      const version = this.requestedVersion;
      const body = this.latestBody;
      let write: Promise<void>;
      try {
        write = Promise.resolve(this.saveBody(body));
      } catch (error) {
        write = Promise.reject(error);
      }

      const task = write.then(() => {
        this.savedVersion = version;
      });
      this.inFlight = task;
      try {
        await task;
      } finally {
        if (this.inFlight === task) this.inFlight = null;
      }
    }
  }

  async cancelAndWait(): Promise<void> {
    this.cancelled = true;
    try {
      await this.inFlight;
    } catch {
      // Deletion can continue after a pending save fails.
    }
  }
}
