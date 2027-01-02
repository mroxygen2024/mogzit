import { randomUUID } from 'node:crypto';
import {
  KYC_NOTICE_VERSION,
  type KycDecision,
  type KycQueueItem,
  type KycReviewDetail,
  type KycSide,
  type PaginationQuery,
  type VerificationResponse,
} from '@mogzit/contracts';
import type { Adapters } from '../../adapters/index.js';
import type { Db } from '../../config/db.js';
import type { Env } from '../../config/env.js';
import { AppError } from '../../middleware/errors.js';
import { cleanIdentityImage, imageCipher } from './images.js';
import { verificationStatusReader } from './status.js';

type Kind = 'FRONT' | 'BACK' | 'SELFIE';
const PURPOSE = 'identity_verification';
const ABANDONED_AFTER_MS = 24 * 60 * 60_000;
const ENVIRONMENT = { mock: 'MOCK', sandbox: 'SANDBOX', production: 'PRODUCTION' } as const;
const kindOf = (side: KycSide): Kind => (side === 'front' ? 'FRONT' : 'BACK');

const notFound = () => new AppError('NOT_FOUND', 'Resource not found');
const conflict = (message: string) => new AppError('CONFLICT', message);

export interface KycDeps {
  env: Env;
  db: Db;
  adapters: Pick<Adapters, 'liveness' | 'storage'>;
}

export function kycService({ env, db, adapters: { liveness, storage } }: KycDeps) {
  const cipher = imageCipher(env.KYC_ENCRYPTION_KEY);
  const statusOf = verificationStatusReader({ env, db });

  const latest = (userId: string) =>
    db.verificationSession.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { kycDocument_sessionId: true },
    });

  /** The owner's attempt that can still be edited. Others are indistinguishable from missing. */
  async function draft(userId: string, sessionId: string) {
    const session = await db.verificationSession.findFirst({
      where: { id: sessionId, userId },
      include: { kycDocument_sessionId: true, identityCheck_sessionId: true },
    });
    if (!session) throw notFound();
    if (session.status !== 'PENDING') throw conflict('This verification can no longer be changed');
    return session;
  }

  async function readImage(sessionId: string, kind: Kind) {
    const document = await db.kycDocument.findUnique({
      where: { sessionId_kind: { sessionId, kind } },
    });
    if (!document) throw notFound();
    return cipher.open(await storage.get(document.objectKey), `${sessionId}:${kind}`);
  }

  async function storeImage(sessionId: string, kind: Kind, image: Buffer) {
    const where = { sessionId_kind: { sessionId, kind } };
    const previous = await db.kycDocument.findUnique({ where });
    const { key } = await storage.put(cipher.seal(image, `${sessionId}:${kind}`));
    await db.kycDocument.upsert({
      where,
      create: { sessionId, kind, objectKey: key },
      update: { objectKey: key, createdAt: new Date() },
    });
    if (previous) await storage.delete(previous.objectKey);
  }

  /** Object first: if that fails the row survives and the retention sweep tries again. */
  async function purge(sessionId: string, kinds?: Kind[]) {
    const documents = await db.kycDocument.findMany({
      where: { sessionId, kind: kinds && { in: kinds } },
    });
    for (const document of documents) {
      await storage.delete(document.objectKey);
      await db.kycDocument.deleteMany({ where: { id: document.id } });
    }
  }

  /** A new portrait or a new capture invalidates the earlier biometric result. */
  async function clearChecks(sessionId: string) {
    await db.identityCheck.deleteMany({ where: { sessionId } });
    await purge(sessionId, ['SELFIE']);
  }

  async function discard(sessionId: string) {
    await purge(sessionId);
    await db.$transaction([
      db.identityCheck.deleteMany({ where: { sessionId } }),
      db.verificationSession.delete({ where: { id: sessionId } }),
    ]);
  }

  async function get(userId: string): Promise<VerificationResponse> {
    const [status, session] = await Promise.all([statusOf(userId), latest(userId)]);
    const has = (kind: Kind) => !!session?.kycDocument_sessionId.some((d) => d.kind === kind);
    return {
      status,
      sessionId: session?.id ?? null,
      uploaded: { front: has('FRONT'), back: has('BACK'), selfie: has('SELFIE') },
      rejectionReason: status === 'REJECTED' ? (session?.decisionReason ?? null) : null,
      simulated: liveness.environment === 'mock',
    };
  }

  return {
    get,

    /** Records consent and opens an attempt, or returns the open one (KYC-01, KYC-06). */
    async start(userId: string) {
      const status = await statusOf(userId);
      if (status === 'PENDING') return get(userId);
      if (status === 'UNDER_REVIEW') throw conflict('Your documents are already under review');
      if (status === 'VERIFIED') throw conflict('Your identity is already verified');
      if (status === 'REVOKED') throw conflict('Contact support about your verification');
      await db.$transaction([
        db.consent.create({
          data: {
            userId,
            purpose: PURPOSE,
            noticeVersion: KYC_NOTICE_VERSION,
            grantedAt: new Date(),
          },
        }),
        db.verificationSession.create({
          data: {
            userId,
            provider: liveness.name,
            providerSessionRef: `draft-${randomUUID()}`,
            expiresAt: new Date(Date.now() + ABANDONED_AFTER_MS),
            policyVersion: KYC_NOTICE_VERSION,
          },
        }),
      ]);
      return get(userId);
    },

    async upload(userId: string, sessionId: string, side: KycSide, data: Uint8Array) {
      await draft(userId, sessionId);
      const image = await cleanIdentityImage(data, 'document');
      if (side === 'front') await clearChecks(sessionId);
      await storeImage(sessionId, kindOf(side), image);
      return get(userId);
    },

    /** The owner's preview of a document side. The selfie is never sent back. */
    async preview(userId: string, sessionId: string, side: KycSide) {
      await draft(userId, sessionId);
      return readImage(sessionId, kindOf(side));
    },

    async startLiveness(userId: string, sessionId: string) {
      const session = await draft(userId, sessionId);
      const kinds = session.kycDocument_sessionId.map((d) => d.kind);
      if (!kinds.includes('FRONT') || !kinds.includes('BACK')) {
        throw conflict('Add both sides of your ID first');
      }
      const started = await liveness.startSession({ userId }).catch(() => {
        throw new AppError('DEPENDENCY_UNAVAILABLE', 'The camera check is unavailable');
      });
      await clearChecks(sessionId);
      await db.verificationSession.update({
        where: { id: sessionId },
        data: {
          providerSessionRef: started.providerSessionRef,
          livenessExpiresAt: started.expiresAt,
        },
      });
      return { expiresAt: started.expiresAt.toISOString() };
    },

    /** One result per provider session: a second capture needs a fresh session (KYC-03). */
    async completeLiveness(userId: string, sessionId: string, data: Uint8Array) {
      const session = await draft(userId, sessionId);
      if (
        !session.livenessExpiresAt ||
        session.livenessExpiresAt <= new Date() ||
        session.identityCheck_sessionId.length > 0
      ) {
        throw conflict('The camera check expired. Start it again.');
      }
      const selfie = await cleanIdentityImage(data, 'selfie');
      const result = await liveness
        .getResult({
          providerSessionRef: session.providerSessionRef,
          selfie,
          portraitDocument: await readImage(sessionId, 'FRONT'),
        })
        .catch(() => null);
      // Consume the session whatever the outcome, so it cannot be replayed.
      const consumed = await db.verificationSession.updateMany({
        where: { id: sessionId, livenessExpiresAt: session.livenessExpiresAt },
        data: { livenessExpiresAt: null },
      });
      if (consumed.count !== 1) throw conflict('The camera check expired. Start it again.');
      if (!result || result.liveness === 'unavailable' || result.faceMatch === 'unavailable') {
        throw new AppError('DEPENDENCY_UNAVAILABLE', 'The camera check is unavailable');
      }
      if (result.liveness !== 'passed') {
        throw new AppError('VALIDATION_FAILED', 'The camera check did not pass', {
          image: ['liveness'],
        });
      }
      await storeImage(sessionId, 'SELFIE', selfie);
      const checkedAt = new Date();
      // A face mismatch is not auto-rejected; a reviewer decides (SRS 1.1).
      await db.identityCheck.createMany({
        data: (
          [
            ['LIVENESS', result.liveness],
            ['FACE_MATCH', result.faceMatch],
          ] as const
        ).map(([type, outcome]) => ({
          sessionId,
          type,
          outcome,
          providerReference: session.providerSessionRef,
          checkedAt,
          environment: ENVIRONMENT[liveness.environment],
        })),
      });
      return get(userId);
    },

    async submit(userId: string, sessionId: string) {
      const session = await draft(userId, sessionId);
      const complete =
        session.kycDocument_sessionId.length === 3 &&
        session.identityCheck_sessionId.some(
          (c) => c.type === 'LIVENESS' && c.outcome === 'passed',
        );
      if (!complete) throw conflict('Finish all three steps first');
      await db.verificationSession.updateMany({
        where: { id: sessionId, status: 'PENDING' },
        data: { status: 'UNDER_REVIEW', submittedAt: new Date() },
      });
      return get(userId);
    },

    /** Withdraws consent and removes an undecided attempt with its images. */
    async withdraw(userId: string, sessionId: string) {
      const session = await db.verificationSession.findFirst({
        where: { id: sessionId, userId, status: { in: ['PENDING', 'UNDER_REVIEW'] } },
      });
      if (!session) throw notFound();
      await discard(sessionId);
      await db.consent.updateMany({
        where: { userId, purpose: PURPOSE, withdrawnAt: null },
        data: { withdrawnAt: new Date() },
      });
      return get(userId);
    },

    async queue({ cursor, limit }: PaginationQuery) {
      const rows = await db.verificationSession.findMany({
        where: { status: 'UNDER_REVIEW' },
        orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
        take: limit + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        include: { user: { select: { name: true, role: true } } },
      });
      const page = rows.slice(0, limit);
      const items: KycQueueItem[] = page.map((row) => ({
        id: row.id,
        name: row.user.name,
        role: row.user.role,
        submittedAt: row.submittedAt!.toISOString(),
      }));
      return { items, nextCursor: rows.length > limit ? page.at(-1)!.id : null };
    },

    /** Every read of the evidence is audited (SRS 10.2). */
    async review(reviewerId: string, sessionId: string, requestId: string) {
      const session = await db.verificationSession.findFirst({
        where: { id: sessionId, status: 'UNDER_REVIEW' },
        include: {
          user: { select: { name: true, role: true } },
          identityCheck_sessionId: true,
        },
      });
      if (!session) throw notFound();
      await db.auditEvent.create({
        data: {
          actorId: reviewerId,
          action: 'kyc.evidence.read',
          resourceType: 'verification_session',
          resourceId: sessionId,
          requestId,
        },
      });
      const image = async (kind: Kind) =>
        `data:image/jpeg;base64,${(await readImage(sessionId, kind)).toString('base64')}`;
      const detail: KycReviewDetail = {
        id: session.id,
        name: session.user.name,
        role: session.user.role,
        submittedAt: session.submittedAt!.toISOString(),
        simulated: session.identityCheck_sessionId.some((c) => c.environment === 'MOCK'),
        checks: session.identityCheck_sessionId.map((c) => ({
          type: c.type as 'LIVENESS' | 'FACE_MATCH',
          outcome: c.outcome,
        })),
        images: {
          front: await image('FRONT'),
          back: await image('BACK'),
          selfie: await image('SELFIE'),
        },
      };
      return detail;
    },

    /** A manual decision. It never records or implies a Fayda provider verification (KYC-09). */
    async decide(reviewerId: string, sessionId: string, input: KycDecision, requestId: string) {
      const approve = input.decision === 'approve';
      const session = await db.verificationSession.findFirst({
        where: { id: sessionId, status: 'UNDER_REVIEW' },
        include: { identityCheck_sessionId: true },
      });
      if (!session) throw conflict('This submission is no longer waiting for review');
      if (session.userId === reviewerId) {
        throw new AppError('FORBIDDEN', 'You cannot review your own submission');
      }
      if (approve) {
        const checks = session.identityCheck_sessionId;
        const outcome = (type: string) => checks.find((c) => c.type === type)?.outcome;
        if (
          outcome('LIVENESS') !== 'passed' ||
          !['passed', 'uncertain'].includes(outcome('FACE_MATCH') ?? '')
        ) {
          throw conflict('The biometric checks do not allow approval');
        }
        if (env.NODE_ENV === 'production' && checks.some((c) => c.environment === 'MOCK')) {
          throw conflict('Mock results cannot be approved in production');
        }
      }
      const now = new Date();
      await db.$transaction(async (tx) => {
        const updated = await tx.verificationSession.updateMany({
          where: { id: sessionId, status: 'UNDER_REVIEW' },
          data: {
            status: approve ? 'VERIFIED' : 'REJECTED',
            decidedAt: now,
            decisionReason: input.reason,
          },
        });
        if (updated.count !== 1) throw conflict('This submission was already decided');
        if (approve) {
          const claim = { adultEligible: true, verifiedAt: now, expiresAt: null };
          await tx.identityClaim.upsert({
            where: { userId: session.userId },
            create: { userId: session.userId, ...claim },
            update: claim,
          });
        }
        await tx.auditEvent.create({
          data: {
            actorId: reviewerId,
            action: approve ? 'kyc.approve' : 'kyc.reject',
            resourceType: 'verification_session',
            resourceId: sessionId,
            reasonCode: 'manual_review',
            requestId,
          },
        });
      });
      // Raw evidence is not needed once decided (SRS 10.3). A failure is retried by the sweep.
      await purge(sessionId).catch(() => {});
      return { id: sessionId };
    },

    /** Removes abandoned drafts after 24 hours and any evidence left on decided attempts. */
    async sweep(now = new Date()) {
      const abandoned = await db.verificationSession.findMany({
        where: {
          status: 'PENDING',
          createdAt: { lt: new Date(now.getTime() - ABANDONED_AFTER_MS) },
        },
        select: { id: true },
      });
      for (const { id } of abandoned) await discard(id);
      const decided = await db.verificationSession.findMany({
        where: { decidedAt: { not: null }, kycDocument_sessionId: { some: {} } },
        select: { id: true },
      });
      for (const { id } of decided) await purge(id);
    },
  };
}
export type KycService = ReturnType<typeof kycService>;
