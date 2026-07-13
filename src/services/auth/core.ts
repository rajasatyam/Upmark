import type { Credentials, Session } from '@/types/domain';
import { SessionRequiredError, isRejectedLogin } from '@/services/api/errors';

export interface StoredAuth {
  session: Session;
  credentials: Credentials | null;
}
export interface AuthDependencies {
  load(): Promise<StoredAuth | null>;
  save(record: StoredAuth | null): Promise<void>;
  signIn(credentials: Credentials): Promise<Session>;
  changed(session: Session | null, renewalRequired: boolean): void;
  resetLocal(): Promise<void>;
  invalidateStoredSession?(): void;
  now?: () => number;
}

/** Owns the real password-grant re-login. There is no backend refresh-token contract. */
export class SessionManager {
  private record: StoredAuth | null = null;
  private epoch = 0;
  private initialization: Promise<void> | null = null;
  private renewal: Promise<Session> | null = null;
  private writes: Promise<void> = Promise.resolve();
  constructor(private readonly deps: AuthDependencies) {}
  getSession() {
    return this.record?.session ?? null;
  }
  getGeneration() {
    return this.epoch;
  }
  private now() {
    return this.deps.now?.() ?? Date.now();
  }
  private persist(record: StoredAuth | null, epoch: number) {
    const write = this.writes
      .catch(() => undefined)
      .then(async () => {
        if (epoch === this.epoch) await this.deps.save(record);
      });
    this.writes = write;
    return write;
  }
  initialize(): Promise<void> {
    if (this.initialization) return this.initialization;
    const epoch = this.epoch;
    this.initialization = this.deps
      .load()
      .then((record) => {
        if (epoch !== this.epoch) return;
        this.record = record;
        this.deps.changed(
          record?.session ?? null,
          Boolean(record && record.session.expiresAt <= this.now()),
        );
      })
      .catch((error: unknown) => {
        this.initialization = null;
        throw error;
      });
    return this.initialization;
  }
  async login(username: string, password: string, remember: boolean): Promise<void> {
    username = username.trim();
    if (!username || !password) throw new RangeError('Enter your ERP username and password.');
    const epoch = ++this.epoch;
    this.renewal = null;
    const session = await this.deps.signIn({ username, password });
    if (epoch !== this.epoch) throw new SessionRequiredError('Sign-in was cancelled.');
    await this.deps.resetLocal();
    if (epoch !== this.epoch) throw new SessionRequiredError('Sign-in was cancelled.');
    const record = { session, credentials: remember ? { username, password } : null };
    await this.persist(record, epoch);
    if (epoch !== this.epoch) throw new SessionRequiredError('Sign-in was cancelled.');
    this.record = record;
    this.deps.changed(session, false);
  }
  async getAuthorizedSession(force = false, rejectedToken?: string): Promise<Session> {
    await this.initialize();
    const current = this.record;
    if (!current) throw new SessionRequiredError();
    if (force && rejectedToken && rejectedToken !== current.session.accessToken)
      return current.session;
    if (!force && current.session.expiresAt > this.now() + 30_000) return current.session;
    if (this.renewal) return this.renewal;
    if (!current.credentials) {
      this.deps.changed(current.session, true);
      throw new SessionRequiredError();
    }
    const epoch = this.epoch;
    const renew = async () => {
      try {
        const session = await this.deps.signIn(current.credentials!);
        if (epoch !== this.epoch) throw new SessionRequiredError('Session changed.');
        if (session.userId !== current.session.userId)
          throw new SessionRequiredError('Your ERP account changed. Sign in again.');
        const record = { ...current, session };
        await this.persist(record, epoch);
        if (epoch !== this.epoch) throw new SessionRequiredError('Session changed.');
        this.record = record;
        this.deps.changed(session, false);
        return session;
      } catch (error) {
        if (epoch === this.epoch) {
          if (isRejectedLogin(error)) {
            this.record = {
              ...current,
              credentials: null,
              session: { ...current.session, expiresAt: 0 },
            };
            await this.persist(this.record, epoch);
          }
          if (epoch === this.epoch) this.deps.changed(current.session, true);
        }
        throw error;
      }
    };
    const pending = renew();
    this.renewal = pending;
    try {
      return await pending;
    } finally {
      if (this.renewal === pending) this.renewal = null;
    }
  }
  async markUnauthorized() {
    if (!this.record) return;
    const epoch = this.epoch;
    const record = {
      ...this.record,
      credentials: null,
      session: { ...this.record.session, expiresAt: 0 },
    };
    this.record = record;
    await this.persist(record, epoch);
    if (epoch === this.epoch) this.deps.changed(record.session, true);
  }
  async logout(): Promise<void> {
    this.deps.invalidateStoredSession?.();
    const epoch = ++this.epoch;
    this.record = null;
    this.renewal = null;
    this.deps.changed(null, false);
    try {
      await this.persist(null, epoch);
    } finally {
      await this.deps.resetLocal();
    }
  }
}
