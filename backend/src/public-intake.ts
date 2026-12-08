import { createHash, createHmac, randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get,
  Headers, HttpException, Post, Query, Req, Res, ServiceUnavailableException,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiHeader, ApiProperty, ApiPropertyOptional, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Equals, isEmail, IsIn, IsString, IsUUID, Length, Matches, ValidateIf } from 'class-validator';
import type { Request, Response } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { config } from './config';
import { Database } from './database';

const locales = ['vi', 'en'] as const;
type Locale = typeof locales[number];
const consentVersion = 'trial-demo-v1';

class TrialRequestDto {
  @ApiProperty({ minLength: 1, maxLength: 120 })
  @IsString()
  @Length(1, 120)
  @Matches(/\S/)
  contact!: string;

  @ApiProperty({ maxLength: 254 })
  @IsString()
  @Length(1, 254)
  channel!: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Length(1, 120)
  @Matches(/\S/)
  learner?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  program!: string;

  @ApiPropertyOptional({ maxLength: 240 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Length(1, 240)
  @Matches(/\S/)
  availability?: string;

  @ApiProperty({ enum: locales })
  @IsIn(locales)
  locale!: Locale;

  @ApiProperty({ enum: [true] })
  @Equals(true)
  consent_accepted!: true;

  @ApiProperty({ enum: [consentVersion] })
  @Equals(consentVersion)
  consent_version!: string;
}

class CatalogQuery {
  @ApiPropertyOptional({ enum: locales, default: 'vi' })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(locales)
  locale?: Locale;
}

class TrialReceipt {
  @ApiProperty()
  reference!: string;
}

export function normalizeChannel(raw: string) {
  const channel = raw.trim();
  if (isEmail(channel)) return channel.toLowerCase();
  const phone = channel.replace(/[ ().-]/g, '');
  if (/^\+?[0-9]{7,15}$/.test(phone)) return phone;
  throw new BadRequestException({ code: 'INVALID_CONTACT_CHANNEL', fields: { channel: 'INVALID_CONTACT_CHANNEL' } });
}

interface ProgramRow extends RowDataPacket {
  id: string;
  code: string;
  slug: string;
  name_vi: string;
  name_en: string;
}

const windowMs = 10 * 60 * 1000;

@ApiTags('Public')
@Controller('public')
export class PublicIntakeController {
  private windowEnds = 0;
  private requests = 0;
  private readonly peerRequests = new Map<string, number>();

  constructor(private readonly db: Database) {}

  @Get('config')
  async catalog(@Query() query: CatalogQuery) {
    const demo = config.trialDemo;
    const [rows] = demo ? await this.db.pool.query<ProgramRow[]>(
      "SELECT id, code, slug, name_vi, name_en FROM programs WHERE state = 'active' AND published_at <= UTC_TIMESTAMP(3) ORDER BY code",
    ) : [[]];
    const programs = rows.map(({ id, code, slug, name_vi, name_en }) => ({
      id, code, slug, label: query.locale === 'en' ? name_en : name_vi,
    }));
    return { programs, demo, accepting_trials: programs.length > 0, consent_version: demo ? consentVersion : null };
  }

  @Post('trial-requests')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: TrialReceipt })
  @ApiResponse({ status: 409, description: 'Key already used with different data' })
  @ApiResponse({ status: 429, description: 'Too many requests; retry after the Retry-After interval' })
  async register(
    @Body() dto: TrialRequestDto, @Headers('idempotency-key') key: string | undefined,
    @Req() req: Request, @Res({ passthrough: true }) res: Response,
  ): Promise<TrialReceipt> {
    if (req.get('origin') !== config.origin) throw new ForbiddenException({ code: 'ORIGIN_REJECTED' });
    if (!req.is('application/json')) throw new HttpException({ code: 'JSON_REQUIRED' }, 415);
    if (!config.trialDemo) throw new ServiceUnavailableException();
    this.limit(req.socket.remoteAddress ?? 'unknown', res);
    if (!key || !/^[A-Za-z0-9_-]{16,120}$/.test(key)) {
      throw new BadRequestException({ code: 'INVALID_IDEMPOTENCY_KEY' });
    }
    const keyHash = createHash('sha256').update(key).digest();
    const contact = dto.contact.trim();
    const channel = normalizeChannel(dto.channel);
    const learner = dto.learner?.trim() ?? null;
    const availability = dto.availability?.trim() ?? null;
    const program = dto.program.toLowerCase();
    const fingerprint = createHmac('sha256', key).update(
      JSON.stringify([contact, channel, learner, availability, program, dto.locale, dto.consent_version]),
    ).digest();
    const id = randomUUID();
    const reference = 'TR-' + randomUUID();
    try {
      // One insert persists the lead and its replay key together. MySQL serializes competing keys.
      const [result] = await this.db.pool.execute<ResultSetHeader>(
        "INSERT INTO leads (id, reference, intake_key_hash, intake_fingerprint, contact_name, channel, learner_name, availability, program_id, locale, consent_version, source, status, consented_at, created_at) " +
        "SELECT ?, ?, ?, ?, ?, ?, ?, ?, id, ?, ?, 'WEBSITE', 'NEW', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) " +
        "FROM programs WHERE id = ? AND state = 'active' AND published_at <= UTC_TIMESTAMP(3)",
        [id, reference, keyHash, fingerprint, contact, channel, learner, availability, dto.locale, dto.consent_version, program],
      );
      if (result.affectedRows === 1) return { reference };
    } catch (error) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'ER_DUP_ENTRY') throw error;
    }
    const [[existing]] = await this.db.pool.execute<(RowDataPacket & { reference: string; intake_fingerprint: Buffer })[]>(
      'SELECT reference, intake_fingerprint FROM leads WHERE intake_key_hash = ?',
      [keyHash],
    );
    if (!existing) throw new BadRequestException({ code: 'PROGRAM_NOT_AVAILABLE' });
    if (!fingerprint.equals(existing.intake_fingerprint)) {
      throw new ConflictException({ code: 'IDEMPOTENCY_CONFLICT' });
    }
    return { reference: existing.reference };
  }

  private limit(peer: string, res: Response) {
    const now = Date.now();
    if (now >= this.windowEnds) {
      this.windowEnds = now + windowMs;
      this.requests = 0;
      this.peerRequests.clear();
    }
    const count = this.peerRequests.get(peer) ?? 0;
    if (count >= 10 || this.requests >= 200) {
      res.set('Retry-After', String(Math.ceil((this.windowEnds - now) / 1000)));
      throw new HttpException({ code: 'RATE_LIMITED' }, 429);
    }
    this.requests++;
    this.peerRequests.set(peer, count + 1);
  }
}
