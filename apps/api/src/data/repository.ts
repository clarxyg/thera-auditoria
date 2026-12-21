import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { ContractData } from '../domain/types';

export abstract class SourceRepository {
  abstract ids(): Promise<string[]>;
  abstract porIds(cdContratos: string[]): Promise<ContractData[]>;
  abstract findById(cdContrato: string): Promise<ContractData | null>;
}

@Injectable()
export class PrismaService extends PrismaClient {}

/** Decimal do Prisma vira texto: o domínio nunca passa dinheiro por float. */
const plain = <T>(row: unknown): T => JSON.parse(JSON.stringify(row)) as T;

@Injectable()
export class PrismaSourceRepository extends SourceRepository {
  constructor(private readonly db: PrismaService) { super(); }

  private async hydrate(contratos: { cd_contrato: string }[]): Promise<ContractData[]> {
    const where = { cd_contrato: { in: contratos.map((c) => c.cd_contrato) } };
    const [lpu, medicoes, faturas, anexos] = await Promise.all([
      this.db.itemLpu.findMany({ where }), this.db.medicao.findMany({ where }),
      this.db.faturaSap.findMany({ where, orderBy: { id: 'asc' } }), this.db.anexoGed.findMany({ where }),
    ]);
    const de = <T>(rows: { cd_contrato: string }[], id: string) => plain<T[]>(rows.filter((r) => r.cd_contrato === id));
    return contratos.map((c) => ({
      contrato: plain(c), lpu: de(lpu, c.cd_contrato), medicoes: de(medicoes, c.cd_contrato),
      faturas: de(faturas, c.cd_contrato), anexos: de(anexos, c.cd_contrato),
    }));
  }

  async ids() {
    return (await this.db.contratoMestre.findMany({ select: { cd_contrato: true }, orderBy: { cd_contrato: 'asc' } })).map((c) => c.cd_contrato);
  }
  async porIds(ids: string[]) {
    return this.hydrate(await this.db.contratoMestre.findMany({ where: { cd_contrato: { in: ids } } }));
  }
  async findById(cd_contrato: string) {
    const c = await this.db.contratoMestre.findUnique({ where: { cd_contrato } });
    return c ? (await this.hydrate([c]))[0] : null;
  }
}
