import { randomUUID } from 'node:crypto';
import {
  KYC_NOTICE_VERSION,
  KYC_REVIEW_STATUSES,
  type KycApprovalBlocker,
  type KycDecision,
  type KycQueueItem,
  type KycQueueMeta,
  type KycQueueQuery,
  type KycReviewDetail,
  type KycReviewStatus,
  type KycSide,
  type VerificationResponse,
} from '@mogzit/contracts';
import type { Adapters } from '../../adapters/index.js';
import type { Db } from '../../config/db.js';
import type { Env } from '../../config/env.js';
import { AppError } from '../../middleware/errors.js';
import { notifyVerificationDecision } from '../notifications/index.js';
import { cleanIdentityImage, imageCipher } from './images.js';
import { verificationStatusReader } from './status.js';

type Kind = 'FRONT' | 'BACK' | 'SELFIE';
const PURPOSE = 'identity_verification';
const ABANDONED_AFTER_MS = 24 * 60 * 60_000;
const ENVIRONMENT = { mock: 'MOCK', sandbox: 'SANDBOX', production: 'PRODUCTION' } as const;
const kindOf = (side: KycSide): Kind => (side === 'front' ? 'FRONT' : 'BACK');

const OUTCOMES = {
  approve: { status: 'VERIFIED', action: 'kyc.approve' },
  reject: { status: 'REJECTED', action: 'kyc.reject' },
  resubmit: { status: 'RETRY_REQUIRED', action: 'kyc.request_resubmission' },
} as const;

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

  /** One rule for what the screen offers and what a decision accepts. */
  function approvalBlocker(
    reviewerId: string,
    session: {
      userId: string;
      submittedAt: Date | null;
      identityCheck_sessionId: { type: string; outcome: string; environment: string }[];
      kycDocument_sessionId: { createdAt: Date }[];
    },
  ): KycApprovalBlocker | null {
    if (session.userId === reviewerId) return 'self';
    const checks = session.identityCheck_sessionId;
    const outcome = (type: string) => checks.find((c) => c.type === type)?.outcome;
    if (
      outcome('LIVENESS') !== 'passed' ||
      !['passed', 'uncertain'].includes(outcome('FACE_MATCH') ?? '')
    ) {
      return 'checks';
    }
    if (env.NODE_ENV === 'production' && checks.some((c) => c.environment !== 'PRODUCTION')) {
      return 'mock';
    }
    // An upload that raced the submission would not be what the checks ran against.
    const documents = session.kycDocument_sessionId;
    const late = documents.some((d) => !session.submittedAt || d.createdAt > session.submittedAt);
    return documents.length !== 3 || late ? 'changed' : null;
  }

  const queueItem = (row: {
    id: string;
    status: string;
    submittedAt: Date | null;
    decidedAt: Date | null;
    user: { name: string; role: string };
  }): KycQueueItem => ({
    id: row.id,
    name: row.user.name,
    role: row.user.role,
    status: row.status as KycReviewStatus,
    submittedAt: row.submittedAt!.toISOString(),
    decidedAt: row.decidedAt?.toISOString() ?? null,
  });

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
      rejectionReason:
        status === 'REJECTED' || status === 'RETRY_REQUIRED'
          ? (session?.decisionReason ?? null)
          : null,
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
      await db.$transaction(async (tx) => {
        // Locks the row, so a decision cannot land between this check and the deletion.
        const { count } = await tx.verificationSession.updateMany({
          where: { id: sessionId, userId, status: { in: ['PENDING', 'UNDER_REVIEW'] } },
          data: { livenessExpiresAt: null },
        });
        if (count !== 1) throw notFound();
        const documents = await tx.kycDocument.findMany({ where: { sessionId } });
        for (const document of documents) await storage.delete(document.objectKey);
        await tx.kycDocument.deleteMany({ where: { sessionId } });
        await tx.identityCheck.deleteMany({ where: { sessionId } });
        await tx.verificationSession.delete({ where: { id: sessionId } });
      });
      await db.consent.updateMany({
        where: { userId, purpose: PURPOSE, withdrawnAt: null },
        data: { withdrawnAt: new Date() },
      });
      return get(userId);
    },

    async queue({ cursor, limit, status, role, q }: KycQueueQuery) {
      const user = {
        ...(role && { role }),
        ...(q && { name: { contains: q, mode: 'insensitive' as const } }),
      };
      const direction = status === 'UNDER_REVIEW' ? 'asc' : 'desc';
      const [rows, totals] = await Promise.all([
        db.verificationSession.findMany({
          where: { status, submittedAt: { not: null }, user },
          // Waiting: oldest first. Decided: most recent first.
          orderBy: [
            status === 'UNDER_REVIEW' ? { submittedAt: direction } : { decidedAt: direction },
            { id: direction },
          ],
          take: limit + 1,
          ...(cursor && { cursor: { id: cursor }, skip: 1 }),
          include: { user: { select: { name: true, role: true } } },
        }),
        db.verificationSession.groupBy({
          by: ['status'],
          where: { status: { in: [...KYC_REVIEW_STATUSES] }, submittedAt: { not: null } },
          _count: { _all: true },
        }),
      ]);
      const page = rows.slice(0, limit);
      const counts = Object.fromEntries(
        KYC_REVIEW_STATUSES.map((s) => [s, totals.find((t) => t.status === s)?._count._all ?? 0]),
      ) as KycQueueMeta['counts'];
      return {
        items: page.map(queueItem),
        nextCursor: rows.length > limit ? page.at(-1)!.id : null,
        counts,
      };
    },

    /** Every read of a record or its evidence is audited (SRS 10.2). */
    async review(reviewerId: string, sessionId: string, requestId: string) {
      const session = await db.verificationSession.findFirst({
        where: { id: sessionId, status: { in: [...KYC_REVIEW_STATUSES] } },
        include: {
          user: { select: { name: true, role: true } },
          identityCheck_sessionId: true,
          kycDocument_sessionId: true,
        },
      });
      if (!session) throw notFound();
      const waiting = session.status === 'UNDER_REVIEW';
      await db.auditEvent.create({
        data: {
          actorId: reviewerId,
          action: waiting ? 'kyc.evidence.read' : 'kyc.record.read',
          resourceType: 'verification_session',
          resourceId: sessionId,
          requestId,
        },
      });
      const image = async (kind: Kind) =>
        session.kycDocument_sessionId.some((d) => d.kind === kind)
          ? `data:image/jpeg;base64,${(await readImage(sessionId, kind)).toString('base64')}`
          : null;
      const [attempts, events] = await Promise.all([
        db.verificationSession.findMany({
          where: { userId: session.userId, status: { in: [...KYC_REVIEW_STATUSES] } },
          orderBy: { createdAt: 'desc' },
        }),
        db.auditEvent.findMany({
          where: { resourceType: 'verification_session', resourceId: sessionId },
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { actor: { select: { name: true } } },
        }),
      ]);
      const detail: KycReviewDetail = {
        ...queueItem(session),
        simulated: session.identityCheck_sessionId.some((c) => c.environment === 'MOCK'),
        approvalBlocker: waiting ? approvalBlocker(reviewerId, session) : null,
        checks: session.identityCheck_sessionId.map((c) => ({
          type: c.type as 'LIVENESS' | 'FACE_MATCH',
          outcome: c.outcome,
          checkedAt: c.checkedAt.toISOString(),
        })),
        images: waiting
          ? {
              front: await image('FRONT'),
              back: await image('BACK'),
              selfie: await image('SELFIE'),
            }
          : null,
        decisionReason: session.decisionReason,
        history: attempts
          .filter((a) => a.submittedAt)
          .map((a) => ({
            id: a.id,
            status: a.status as KycReviewStatus,
            submittedAt: a.submittedAt!.toISOString(),
            decidedAt: a.decidedAt?.toISOString() ?? null,
            reason: a.decisionReason,
          })),
        audit: events.map((e) => ({
          id: e.id,
          action: e.action,
          reviewer: e.actor?.name ?? null,
          at: e.createdAt.toISOString(),
        })),
      };
      return detail;
    },

    /** A manual decision. It never records or implies a Fayda provider verification (KYC-09). */
    async decide(reviewerId: string, sessionId: string, input: KycDecision, requestId: string) {
      const approve = input.decision === 'approve';
      const outcome = OUTCOMES[input.decision];
      const session = await db.verificationSession.findFirst({
        where: { id: sessionId, status: 'UNDER_REVIEW' },
        include: { identityCheck_sessionId: true, kycDocument_sessionId: true },
      });
      if (!session) throw conflict('This submission is no longer waiting for review');
      if (session.userId === reviewerId) {
        throw new AppError('FORBIDDEN', 'You cannot review your own submission');
      }
      const blocker = approve ? approvalBlocker(reviewerId, session) : null;
      if (blocker === 'mock') throw conflict('Mock results cannot be approved in production');
      if (blocker) throw conflict('The biometric checks do not allow approval');
      const now = new Date();
      await db.$transaction(async (tx) => {
        const updated = await tx.verificationSession.updateMany({
          where: { id: sessionId, status: 'UNDER_REVIEW' },
          data: { status: outcome.status, decidedAt: now, decisionReason: input.reason },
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
            action: outcome.action,
            resourceType: 'verification_session',
            resourceId: sessionId,
            reasonCode: 'manual_review',
            requestId,
          },
        });
        await notifyVerificationDecision(tx, session.userId, outcome.status);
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
