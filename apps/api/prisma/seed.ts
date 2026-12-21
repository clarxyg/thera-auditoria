import { PrismaClient } from '@prisma/client';
import { gerarDemo } from '../src/data/demo-volume';
import { FIXTURES as BASE } from '../src/data/fixtures';

// cenários de borda + volume extra de demonstração
const FIXTURES = [...BASE, ...gerarDemo()];

const db = new PrismaClient();
async function main() {
  await db.$transaction([
    db.alerta.deleteMany(), db.decisao.deleteMany(), db.minutaIa.deleteMany(), db.chamadaIa.deleteMany(), db.contratoMestre.deleteMany(), db.itemLpu.deleteMany(),
    db.medicao.deleteMany(), db.faturaSap.deleteMany(), db.anexoGed.deleteMany(),
    db.contratoMestre.createMany({ data: FIXTURES.map((f) => f.contrato) }),
    db.itemLpu.createMany({ data: FIXTURES.flatMap((f) => f.lpu) }),
    db.medicao.createMany({ data: FIXTURES.flatMap((f) => f.medicoes) }),
    db.faturaSap.createMany({ data: FIXTURES.flatMap((f) => f.faturas) }),
    db.anexoGed.createMany({ data: FIXTURES.flatMap((f) => f.anexos) }),
  ]);
  console.log(`Seed: ${FIXTURES.length} contratos.`);
}
main().finally(() => db.$disconnect());
