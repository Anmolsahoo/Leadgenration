import type { AuthUser, UserRole } from '@leadsphere/contracts';
import type { PasswordService } from '../src/modules/auth/password.service.js';
import type {
  CreateRefreshSessionInput,
  RefreshSessionRecord,
  RefreshSessionRepository,
} from '../src/modules/auth/refresh-session.repository.js';
import type {
  CreateUserInput,
  UserRepository,
  UserWithPassword,
} from '../src/modules/users/user.repository.js';
import { EmailAlreadyExistsError } from '../src/modules/users/user.errors.js';

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, UserWithPassword>();
  private readonly googleSubjects = new Map<string, string>();
  private nextUserId = 1;

  public create(input: CreateUserInput): Promise<AuthUser> {
    if (this.users.has(input.email)) throw new EmailAlreadyExistsError();
    const user: UserWithPassword = {
      id: String(this.nextUserId++),
      email: input.email,
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      role: input.role ?? 'USER',
      status: 'ACTIVE',
    };
    this.users.set(user.email, user);
    return Promise.resolve(this.toAuthUser(user));
  }

  public findByEmailWithPassword(email: string): Promise<UserWithPassword | null> {
    return Promise.resolve(this.users.get(email) ?? null);
  }

  public findActiveById(id: string): Promise<AuthUser | null> {
    const user = [...this.users.values()].find((candidate) => candidate.id === id);
    return Promise.resolve(user?.status === 'ACTIVE' ? this.toAuthUser(user) : null);
  }

  public findOrCreateGoogleUser(input: {
    subject: string;
    email: string;
    displayName: string;
  }): Promise<AuthUser> {
    const linkedEmail = this.googleSubjects.get(input.subject);
    const existing = this.users.get(linkedEmail ?? input.email);
    if (existing) {
      this.googleSubjects.set(input.subject, existing.email);
      return Promise.resolve(this.toAuthUser(existing));
    }
    const user: UserWithPassword = {
      id: String(this.nextUserId++),
      email: input.email,
      displayName: input.displayName,
      role: 'USER',
      status: 'ACTIVE',
    };
    this.users.set(user.email, user);
    this.googleSubjects.set(input.subject, user.email);
    return Promise.resolve(this.toAuthUser(user));
  }

  public findByEmployeeId(employeeId: string): Promise<AuthUser | null> {
    const user = [...this.users.values()].find(
      (u) => u.employeeId === employeeId && u.status === 'ACTIVE',
    );
    return Promise.resolve(user ? this.toAuthUser(user) : null);
  }

  public findByRole(
    role: UserRole,
    status: 'ACTIVE' | 'SUSPENDED' = 'ACTIVE',
  ): Promise<AuthUser[]> {
    const users = [...this.users.values()].filter((u) => u.role === role && u.status === status);
    return Promise.resolve(users.map((u) => this.toAuthUser(u)));
  }

  public findByManagerId(managerId: string): Promise<AuthUser[]> {
    const users = [...this.users.values()].filter(
      (u) => u.managerId === managerId && u.status === 'ACTIVE',
    );
    return Promise.resolve(users.map((u) => this.toAuthUser(u)));
  }

  public findByTeamId(teamId: string): Promise<AuthUser[]> {
    const users = [...this.users.values()].filter(
      (u) => u.teamId === teamId && u.status === 'ACTIVE',
    );
    return Promise.resolve(users.map((u) => this.toAuthUser(u)));
  }

  private toAuthUser(user: UserWithPassword): AuthUser {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    };
  }
}

export class InMemoryRefreshSessionRepository implements RefreshSessionRepository {
  public readonly sessions = new Map<string, RefreshSessionRecord>();
  private nextSessionId = 1;

  public nextId(): string {
    return String(this.nextSessionId++);
  }

  public create(input: CreateRefreshSessionInput): Promise<void> {
    this.sessions.set(input.id, {
      id: input.id,
      userId: input.userId,
      familyId: input.familyId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
    });
    return Promise.resolve();
  }

  public consume(id: string, tokenHash: string, replacementId: string): Promise<boolean> {
    void replacementId;
    const session = this.sessions.get(id);
    if (
      !session ||
      session.tokenHash !== tokenHash ||
      session.rotatedAt !== undefined ||
      session.revokedAt !== undefined ||
      session.expiresAt <= new Date()
    ) {
      return Promise.resolve(false);
    }

    session.rotatedAt = new Date();
    return Promise.resolve(true);
  }

  public findById(id: string): Promise<RefreshSessionRecord | null> {
    return Promise.resolve(this.sessions.get(id) ?? null);
  }

  public revokeFamily(familyId: string): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.familyId === familyId) session.revokedAt = new Date();
    }
    return Promise.resolve();
  }

  public revokeSession(id: string): Promise<void> {
    const session = this.sessions.get(id);
    if (session) session.revokedAt = new Date();
    return Promise.resolve();
  }
}

export class FastPasswordService implements PasswordService {
  public hash(password: string): Promise<string> {
    return Promise.resolve(`test-hash:${password}`);
  }

  public verify(hash: string, password: string): Promise<boolean> {
    return Promise.resolve(hash === `test-hash:${password}`);
  }
}
