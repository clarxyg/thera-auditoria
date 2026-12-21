import { HttpException } from '@nestjs/common';
import { AuditStore, Chamada } from '../audit/store';

/**
 * Limite de chamadas à IA por usuário, em janela móvel de 1 minuto. Só conta o que de fato chama o modelo.
 * A contagem vem do registro no banco: sobrevive a reinício e vale para várias instâncias da API.
 */
export class LimiteIa {
  constructor(private readonly store: AuditStore, private readonly porMinuto = 10, private readonly agora = Date.now) {}

  async consumir(usuarioId: string, tipo: Chamada['tipo'], referencia: string) {
    const s = await this.store.registrarChamada({ usuarioId, tipo, referencia }, this.porMinuto, new Date(this.agora()));
    if (s !== null) throw new HttpException(`Você fez muitos pedidos à IA em pouco tempo. Espere ${s} segundos.`, 429);
  }
}
