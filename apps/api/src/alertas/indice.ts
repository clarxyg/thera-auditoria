import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { SourceRepository } from '../data/repository';
import { auditar, Excecao } from '../domain/engine';
import { ContractData } from '../domain/types';
import { AlertaStore } from './store';

const LOTE = 200;

/**
 * Mantém a tabela de alertas em dia com a origem: ao subir a API, a cada intervalo e quando um detalhe mostra
 * que um contrato mudou. Só a lista lê daqui; detalhe e decisão sempre calculam na hora.
 */
@Injectable()
export class IndiceAlertas implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Alertas');
  private relogio?: NodeJS.Timeout;
  private rodando = false;
  constructor(private readonly repo: SourceRepository, private readonly store: AlertaStore) {}

  async onModuleInit() {
    await this.atualizar();
    const segundos = Number(process.env.ALERTAS_ATUALIZAR_SEG) || 60;
    this.relogio = setInterval(() => void this.atualizar(), segundos * 1000);
    this.relogio.unref();
  }
  onModuleDestroy() { clearInterval(this.relogio); }

  async atualizar() {
    if (this.rodando) return; // uma rodada por vez
    this.rodando = true;
    try {
      const ids = await this.repo.ids();
      for (let i = 0; i < ids.length; i += LOTE) {
        const lote = ids.slice(i, i + LOTE);
        await this.store.substituir(lote, (await this.repo.porIds(lote)).flatMap(auditar));
      }
      await this.store.removerOutros(ids);
    } catch (e) {
      this.log.error(`não foi possível atualizar os alertas: ${e instanceof Error ? e.message.slice(0, 200) : 'erro desconhecido'}`);
    } finally {
      this.rodando = false;
    }
  }

  /** O detalhe já calculou o contrato: se o resultado difere do guardado, a lista é corrigida na hora. */
  async conferir(d: ContractData, calculados: Excecao[] = auditar(d)) {
    const id = d.contrato.cd_contrato;
    const guardados = (await this.store.retratos(id)).sort().join();
    if (guardados !== calculados.map((e) => e.fingerprint).sort().join()) await this.store.substituir([id], calculados);
  }
}
