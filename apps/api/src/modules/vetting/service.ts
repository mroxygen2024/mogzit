import { randomUUID } from 'node:crypto';
import {
  MAX_EXPERIENCES,
  MAX_REFERENCES,
  type Credential,
  type credentialDecisionSchema,
  type CredentialOverview,
  type credentialQueueQuerySchema,
  type CredentialReviewDetail,
  type CredentialType,
  type DocumentType,
  type Experience,
  type experienceSchema,
  type referenceSchema,
} from '@mogzit/contracts';
import type { z } from 'zod';
import type { Adapters } from '../../adapters/index.js';
import type { Db } from '../../config/db.js';
import type { Env } from '../../config/env.js';
import { AppError } from '../../middleware/errors.js';
import { imageCipher, verificationStatusReader } from '../kyc/index.js';
import { cleanDocument } from './documents.js';
import { effectiveStatus, screeningReader } from './status.js';

export interface VettingDeps {
  env: Env;
  db: Db;
  adapters: Pick<Adapters, 'storage'>;
}

const RESOURCE = 'caregiver_credential';
const OUTCOMES = {
  approve: { from: 'SUBMITTED', to: 'APPROVED', action: 'credential.approve' },
  reject: { from: 'SUBMITTED', to: 'REJECTED', action: 'credential.reject' },
  resubmit: {
    from: 'SUBMITTED',
    to: 'RESUBMISSION_REQUIRED',
    action: 'credential.request_resubmission',
  },
  revoke: { from: 'APPROVED', to: 'REVOKED', action: 'credential.revoke' },
} as const;

const notFound = () => new AppError('NOT_FOUND', 'Resource not found');
const conflict = (message: string) => new AppError('CONFLICT', message);
const invalid = (field: string, message: string) =>
  new AppError('VALIDATION_FAILED', 'Check the highlighted fields', { [field]: [message] });
const isDuplicate = (err: unknown) => (err as { code?: string } | null)?.code === 'P2002';

type Row = NonNullable<Awaited<ReturnType<Db['caregiverCredential']['findUnique']>>>;
type ExperienceRow = NonNullable<Awaited<ReturnType<Db['caregiverExperience']['findUnique']>>>;

const experienceOf = ({ id, title, place, startMonth, endMonth, duties }: ExperienceRow) =>
  ({ id, title, place, startMonth, endMonth, duties }) satisfies Experience;

export function vettingService({ env, db, adapters: { storage } }: VettingDeps) {
  // The context binds each ciphertext to one credential, so it never opens as an ID image.
  const cipher = imageCipher(env.KYC_ENCRYPTION_KEY);
  const context = (id: string) => `credential:${id}`;
  const screeningOf = screeningReader({ env, db });
  const verificationOf = verificationStatusReader({ env, db });

  const ensureProfile = (userId: string) =>
    db.nannyProfile.upsert({ where: { userId }, create: { userId }, update: {} });

  const experiencesOf = async (nannyId: string) =>
    (
      await db.caregiverExperience.findMany({
        where: { nannyId },
        orderBy: [{ startMonth: 'desc' }, { id: 'asc' }],
      })
    ).map(experienceOf);

  const credentialOf = (row: Row): Credential => ({
    id: row.id,
    type: row.type as CredentialType,
    status: effectiveStatus(row),
    submittedAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    reason: row.status === 'APPROVED' ? null : row.decisionReason,
    contentType: row.contentType,
    reference:
      row.type === 'REFERENCE'
        ? { name: row.refereeName ?? '', relationship: row.relationship ?? '' }
        : null,
  });

  async function overview(userId: string): Promise<CredentialOverview> {
    const [screening, rows, experiences] = await Promise.all([
      screeningOf(userId),
      db.caregiverCredential.findMany({
        where: { nannyId: userId },
        orderBy: { createdAt: 'desc' },
      }),
      experiencesOf(userId),
    ]);
    return { screening, credentials: rows.map(credentialOf), experiences };
  }

  const openDocument = async (row: Row) =>
    `data:${row.contentType};base64,${cipher
      .open(await storage.get(row.privateObjectKey!), context(row.id))
      .toString('base64')}`;

  /** Objects go only after their rows are gone, so a row never points at nothing. */
  const dropObjects = (keys: (string | null)[]) =>
    Promise.allSettled(keys.flatMap((key) => (key ? [storage.delete(key)] : [])));

  const audit = (actorId: string, action: string, resourceId: string, requestId: string) => ({
    data: { actorId, action, resourceType: RESOURCE, resourceId, requestId },
  });

  /** Replaces an undecided or refused document. An approved one stays valid until renewed. */
  async function upload(userId: string, type: DocumentType, body: Buffer) {
    const { data, contentType } = await cleanDocument(body);
    await ensureProfile(userId);
    const id = randomUUID();
    const { key } = await storage.put(cipher.seal(data, context(id)));
    const replaced: (string | null)[] = [];
    try {
      await db.$transaction(async (tx) => {
        const open = {
          in: ['SUBMITTED' as const, 'REJECTED' as const, 'RESUBMISSION_REQUIRED' as const],
        };
        const rows = await tx.caregiverCredential.findMany({
          where: { nannyId: userId, type, status: open },
        });
        for (const row of rows) {
          const { count } = await tx.caregiverCredential.deleteMany({
            where: { id: row.id, status: open },
          });
          if (count === 1) replaced.push(row.privateObjectKey);
        }
        await tx.caregiverCredential.create({
          data: { id, nannyId: userId, type, privateObjectKey: key, contentType },
        });
      });
    } catch (err) {
      await dropObjects([key]);
      if (isDuplicate(err)) throw conflict('Another upload of this document just finished');
      throw err;
    }
    await dropObjects(replaced);
    return overview(userId);
  }

  const referenceData = (userId: string, input: z.output<typeof referenceSchema>) => {
    const id = randomUUID();
    return {
      id,
      nannyId: userId,
      type: 'REFERENCE',
      refereeName: input.name,
      relationship: input.relationship,
      encryptedContact: cipher.seal(Buffer.from(input.contact), context(id)).toString('base64'),
      consentedAt: new Date(),
    };
  };

  return {
    overview,
    upload,

    async document(userId: string, id: string) {
      const row = await db.caregiverCredential.findFirst({ where: { id, nannyId: userId } });
      if (!row?.privateObjectKey) throw notFound();
      return openDocument(row);
    },

    /** A revoked record stays, so that deleting it cannot hide the decision. */
    async remove(userId: string, id: string, requestId: string) {
      const where = { id, nannyId: userId };
      const row = await db.caregiverCredential.findFirst({ where });
      if (!row) throw notFound();
      await db.$transaction(async (tx) => {
        const { count } = await tx.caregiverCredential.deleteMany({
          where: { ...where, status: { not: 'REVOKED' } },
        });
        if (count !== 1) throw conflict('A revoked credential cannot be deleted');
        await tx.auditEvent.create(audit(userId, 'credential.delete', id, requestId));
      });
      await dropObjects([row.privateObjectKey]);
      return overview(userId);
    },

    async addReference(userId: string, input: z.output<typeof referenceSchema>) {
      await ensureProfile(userId);
      const count = await db.caregiverCredential.count({
        where: { nannyId: userId, type: 'REFERENCE' },
      });
      if (count >= MAX_REFERENCES) throw conflict('You have added the most references allowed');
      await db.caregiverCredential.create({ data: referenceData(userId, input) });
      return overview(userId);
    },

    /** A corrected reference is a new submission: an earlier approval does not carry over. */
    async replaceReference(userId: string, id: string, input: z.output<typeof referenceSchema>) {
      await db.$transaction(async (tx) => {
        const { count } = await tx.caregiverCredential.deleteMany({
          where: { id, nannyId: userId, type: 'REFERENCE', status: { not: 'REVOKED' } },
        });
        if (count !== 1) throw notFound();
        await tx.caregiverCredential.create({ data: referenceData(userId, input) });
      });
      return overview(userId);
    },

    async addExperience(userId: string, input: z.output<typeof experienceSchema>) {
      await ensureProfile(userId);
      const count = await db.caregiverExperience.count({ where: { nannyId: userId } });
      if (count >= MAX_EXPERIENCES) throw conflict('You have added the most entries allowed');
      await db.caregiverExperience.create({ data: { nannyId: userId, ...input } });
      return overview(userId);
    },

    async removeExperience(userId: string, id: string) {
      const { count } = await db.caregiverExperience.deleteMany({ where: { id, nannyId: userId } });
      if (count !== 1) throw notFound();
      return overview(userId);
    },

    async queue({ cursor, limit, status, type, q }: z.output<typeof credentialQueueQuerySchema>) {
      const now = new Date();
      const filter = {
        EXPIRED: { status: 'APPROVED' as const, expiresAt: { lte: now } },
        APPROVED: {
          status: 'APPROVED' as const,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      };
      const direction = status === 'SUBMITTED' ? 'asc' : 'desc';
      const rows = await db.caregiverCredential.findMany({
        where: {
          ...(status === 'EXPIRED' || status === 'APPROVED' ? filter[status] : { status }),
          ...(type && { type }),
          ...(q && { nanny: { user: { name: { contains: q, mode: 'insensitive' as const } } } }),
        },
        // Waiting: oldest first. Decided: newest first.
        orderBy: [{ createdAt: direction }, { id: direction }],
        take: limit + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        include: { nanny: { select: { user: { select: { name: true } } } } },
      });
      const page = rows.slice(0, limit);
      return {
        items: page.map((row) => ({
          id: row.id,
          name: row.nanny.user.name,
          type: row.type as CredentialType,
          status: effectiveStatus(row, now),
          submittedAt: row.createdAt.toISOString(),
          decidedAt: row.decidedAt?.toISOString() ?? null,
        })),
        nextCursor: rows.length > limit ? page.at(-1)!.id : null,
      };
    },

    /** Audited before anything private is decrypted (SRS 10.2). */
    async review(reviewerId: string, id: string, requestId: string) {
      const row = await db.caregiverCredential.findUnique({
        where: { id },
        include: { nanny: { select: { user: { select: { name: true } } } } },
      });
      if (!row) throw notFound();
      await db.auditEvent.create(audit(reviewerId, 'credential.evidence.read', id, requestId));
      const [identity, experiences, events, document] = await Promise.all([
        verificationOf(row.nannyId),
        experiencesOf(row.nannyId),
        db.auditEvent.findMany({
          where: { resourceType: RESOURCE, resourceId: id },
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { actor: { select: { name: true } } },
        }),
        row.privateObjectKey ? openDocument(row) : null,
      ]);
      const { reference, ...credential } = credentialOf(row);
      const detail: CredentialReviewDetail = {
        id,
        name: row.nanny.user.name,
        type: credential.type,
        status: credential.status,
        submittedAt: credential.submittedAt,
        decidedAt: row.decidedAt?.toISOString() ?? null,
        identity,
        issuer: row.issuer,
        expiresAt: credential.expiresAt,
        reason: row.decisionReason,
        document,
        reference: reference && {
          ...reference,
          contact: cipher
            .open(Buffer.from(row.encryptedContact!, 'base64'), context(id))
            .toString('utf8'),
        },
        experiences,
        audit: events.map((e) => ({
          id: e.id,
          action: e.action,
          reviewer: e.actor?.name ?? null,
          at: e.createdAt.toISOString(),
        })),
      };
      return detail;
    },

    /** Records a document review or a reference call. It never claims a provider check. */
    async decide(
      reviewerId: string,
      id: string,
      input: z.output<typeof credentialDecisionSchema>,
      requestId: string,
    ) {
      const outcome = OUTCOMES[input.decision];
      const row = await db.caregiverCredential.findUnique({ where: { id } });
      if (!row) throw conflict('This credential was replaced or deleted');
      if (row.nannyId === reviewerId) {
        throw new AppError('FORBIDDEN', 'You cannot review your own credential');
      }
      let findings = {};
      if (input.decision === 'approve' && row.type !== 'REFERENCE') {
        if (!input.issuer) throw invalid('issuer', 'Enter the issuer shown on the document');
        if (input.expiresOn === undefined) {
          throw invalid('expiresOn', 'Enter the expiry date or confirm there is none');
        }
        // Valid through the end of the printed day in Addis Ababa.
        const expiresAt = input.expiresOn && new Date(`${input.expiresOn}T23:59:59+03:00`);
        if (expiresAt && expiresAt <= new Date()) {
          throw invalid('expiresOn', 'This document has expired');
        }
        findings = { issuer: input.issuer, expiresAt: expiresAt || null };
      }
      const renewed = await db.$transaction(async (tx) => {
        const { count } = await tx.caregiverCredential.updateMany({
          where: { id, status: outcome.from },
          data: {
            ...findings,
            status: outcome.to,
            reviewerId,
            decidedAt: new Date(),
            decisionReason: input.reason,
          },
        });
        if (count !== 1) throw conflict('This credential was already decided');
        await tx.auditEvent.create(audit(reviewerId, outcome.action, id, requestId));
        if (input.decision !== 'approve' || row.type === 'REFERENCE') return [];
        const where = {
          nannyId: row.nannyId,
          type: row.type,
          status: 'APPROVED' as const,
          id: { not: id },
        };
        const previous = await tx.caregiverCredential.findMany({ where });
        await tx.caregiverCredential.deleteMany({ where });
        return previous.map((p) => p.privateObjectKey);
      });
      await dropObjects(renewed);
      return { id };
    },
  };
}
export type VettingService = ReturnType<typeof vettingService>;
