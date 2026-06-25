export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "AppError";
  }

  /** Fastify expects `statusCode` on thrown errors. */
  get statusCode(): number {
    return this.status;
  }
}
