import { createHash } from 'node:crypto';
import { br, toIso } from './dates';
import { parseObsJuridica } from './legal';
import { brl, D, Decimal, money } from './money';
import { origemDoPreco, precoVigente } from './pricing';
import { Achado, Contexto, regrasDe } from './rules';
import { ContractData, FaturaSap } from './types';

export interface Excecao {
  id: string; cdContrato: string; cdRegional: string; nrDocMiro: string;
  competencia: string | null; dtEmissao: string; valorLiquido: string; valorEmRisco: string;
  achados: Achado[]; memoria: string[];
  /** muda se qualquer dado que sustenta o alerta mudar; protege decisões tomadas sobre tela velha */
  fingerprint: string;
}

export function vigencia(d: ContractData) {
  const c = d.contrato;
  const inicio = toIso(c.dt_inicio_orig);
  const fimOriginal = toIso(c.dt_fim_orig);
  const fim = c.dt_prorrogacao_fim ? toIso(c.dt_prorrogacao_fim) : fimOriginal;
  return { inicio, fimOriginal, fim };
}

const liquido = (entradas: FaturaSap[], campo: 'vl_total_movimento' | 'qtd_faturada') =>
  entradas.reduce((acc, f) => {
    const v = D(f[campo]).abs(); // ESTORNO chega positivo na origem
    return f.tp_movimento === 'ESTORNO' ? acc.minus(v) : acc.plus(v);
  }, D(0));

export function saldo(d: ContractData) {
  const c = d.contrato;
  const teto = D(c.vl_teto_inicial).plus(D(c.vl_aditivo_1)).plus(D(c.vl_aditivo_2));
  const consumido = liquido(d.faturas, 'vl_total_movimento');
  return {
    teto: money(teto), consumido: money(consumido), saldo: money(teto.minus(consumido)),
    saldoInformadoNaOrigem: money(D(c.vl_saldo_calculado)),
  };
}

const primeira = (e: FaturaSap[]) => e.map((f) => toIso(f.dt_emissao_nf)).sort()[0];

/**
 * Separa os lançamentos de um documento por boletim: cada um tem preço, quantidade e competência próprios.
 * Estorno sem boletim abate o grupo de mesmo preço unitário; sem par, o primeiro com valor suficiente.
 */
function porBoletim(entradas: FaturaSap[]): [string | null, FaturaSap[]][] {
  const grupos = new Map<string | null, FaturaSap[]>();
  const juntar = (ref: string | null, f: FaturaSap) => grupos.set(ref, [...(grupos.get(ref) ?? []), f]);
  const soltos = entradas.filter((f) => f.tp_movimento === 'ESTORNO' && !f.id_boletim_ref);
  for (const f of entradas) if (!soltos.includes(f)) juntar(f.id_boletim_ref, f);
  for (const f of soltos) {
    const cabem = [...grupos].filter(([, g]) => liquido(g, 'vl_total_movimento').gte(D(f.vl_total_movimento).abs()));
    const alvo = cabem.find(([, g]) => g.some((o) => o.tp_movimento === 'FATURA' && D(o.vl_unitario_cobrado).eq(D(f.vl_unitario_cobrado)))) ?? cabem[0];
    juntar(alvo ? alvo[0] : null, f);
  }
  return [...grupos];
}

/**
 * Estorno retroativo lançado com outro número de documento: junta-se à fatura que ele reverte
 * (mesmo boletim, emitida antes, com valor suficiente). Sem isso o original seguiria valendo.
 */
function anularEstornos(docs: Map<string, FaturaSap[]>) {
  const estornos = [...docs].filter(([, e]) => e.every((f) => f.tp_movimento === 'ESTORNO'))
    .sort((a, b) => primeira(a[1]).localeCompare(primeira(b[1])));
  for (const [miro, entradas] of estornos) {
    const semPar: FaturaSap[] = [];
    for (const [ref, grupo] of porBoletim(entradas)) {
      const valor = liquido(grupo, 'vl_total_movimento').abs();
      const alvo = ref === null ? undefined : [...docs]
        .filter(([m, e]) => m !== miro && primeira(e) <= primeira(grupo) &&
          liquido(e.filter((f) => f.id_boletim_ref === ref), 'vl_total_movimento').gte(valor))
        .sort((a, b) => primeira(b[1]).localeCompare(primeira(a[1])))[0];
      if (alvo) alvo[1].push(...grupo);
      else semPar.push(...grupo); // sem fatura que o explique: segue como estorno sem fatura
    }
    if (semPar.length) docs.set(miro, semPar);
    else docs.delete(miro);
  }
}

export function auditar(d: ContractData): Excecao[] {
  const { inicio, fim } = vigencia(d);
  const eventos = parseObsJuridica(d.contrato.ds_obs_juridica);
  const teto = D(saldo(d).teto);

  const docs = new Map<string, FaturaSap[]>();
  for (const f of d.faturas) docs.set(f.nr_doc_miro, [...(docs.get(f.nr_doc_miro) ?? []), f]);
  anularEstornos(docs);
  // ordem estável: data de emissão do primeiro lançamento, depois número
  const emissao = (e: FaturaSap[]) => e.map((f) => toIso(f.dt_emissao_nf)).sort()[0];
  const ordenados = [...docs].sort((a, b) => emissao(a[1]).localeCompare(emissao(b[1])) || a[0].localeCompare(b[0]));

  const faturadoPorBoletim = new Map<string, Decimal>();
  let acumulado = D(0);
  const excecoes: Excecao[] = [];

  for (const [miro, entradas] of ordenados) {
    const valor = liquido(entradas, 'vl_total_movimento');
    const qtd = liquido(entradas, 'qtd_faturada');
    if (valor.isZero() && qtd.isZero()) continue; // totalmente estornado
    const achados: Achado[] = [];
    const memoria = entradas.map((f) => `${f.tp_movimento === 'ESTORNO' ? 'Estornado' : 'Cobrado'} em ${br(toIso(f.dt_emissao_nf))}: ${f.qtd_faturada} × ${brl(f.vl_unitario_cobrado)} = ${brl(f.vl_total_movimento)}`);
    memoria.push(`Total do documento: ${brl(valor)}`);

    let competencia: string | null = null;
    let riscoDosBoletins = D(0);
    const grupos = porBoletim(entradas);

    // documento com estorno maior que o faturado é problema do documento, não de um boletim
    if (valor.lt(0)) {
      achados.push({ codigo: 'ESTORNO_SEM_FATURA', descricao: 'O valor estornado é maior que o valor cobrado neste documento.', valorEmRisco: money(valor.abs()), bloqueiaTotal: false });
      riscoDosBoletins = valor.abs();
    } else for (const [ref, grupo] of grupos) {
      const valorGrupo = liquido(grupo, 'vl_total_movimento');
      const qtdGrupo = liquido(grupo, 'qtd_faturada');
      if (valorGrupo.isZero() && qtdGrupo.isZero()) continue; // parte totalmente estornada
      const doGrupo: Achado[] = [];
      const medicao = d.medicoes.find((m) => m.id_boletim === ref);

      if (valorGrupo.lt(0)) {
        doGrupo.push({ codigo: 'ESTORNO_SEM_FATURA', descricao: `O valor estornado é maior que o valor cobrado ${ref ? `no boletim ${ref}` : 'na parte sem boletim'}.`, valorEmRisco: money(valorGrupo.abs()), bloqueiaTotal: false });
      } else if (!medicao) {
        // Sem boletim não há item nem competência: nada de adivinhar o preço.
        const parte = grupos.length > 1 ? `Há ${brl(valorGrupo)} cobrados` : 'O documento foi cobrado';
        doGrupo.push({ codigo: 'SEM_BOLETIM', descricao: `${parte} sem boletim de medição. Sem ele, não dá para saber quando o serviço foi feito nem conferir o preço.`, valorEmRisco: money(valorGrupo), bloqueiaTotal: true });
      } else {
        const execucao = toIso(medicao.dt_execucao_servico);
        if (!competencia || execucao < competencia) competencia = execucao;
        const preco = precoVigente(d.lpu, medicao.cd_item_servico, execucao);
        const jaFaturado = faturadoPorBoletim.get(medicao.id_boletim) ?? D(0);
        const ctx: Contexto = {
          valorLiquido: valorGrupo, qtdLiquida: qtdGrupo, medicao, execucao, preco, inicio, fim, eventos,
          saldoMedido: D(medicao.qtd_medida).minus(jaFaturado),
        };
        memoria.push(`Medido no boletim ${medicao.id_boletim}: ${medicao.qtd_medida} unidades de ${medicao.cd_item_servico} em ${br(execucao)}, com SLA de ${medicao.pct_sla_atingido}%`);
        if (preco) {
          memoria.push(`Preço do contrato nessa data: ${brl(preco.vl_unitario)} (${origemDoPreco(preco.nr_aditivo_origem)})`);
          memoria.push(`Com esse preço, seria: ${qtdGrupo} × ${brl(preco.vl_unitario)} = ${brl(qtdGrupo.times(D(preco.vl_unitario)))}`);
        }
        for (const regra of regrasDe(d.contrato.cd_categoria)) {
          const a = regra(ctx);
          if (a) doGrupo.push(a);
        }
        faturadoPorBoletim.set(medicao.id_boletim, jaFaturado.plus(qtdGrupo));
      }

      // Sem contar duas vezes dentro do boletim: bloqueio total = líquido; parciais somam, limitados a ele.
      const soma = doGrupo.reduce((t, a) => t.plus(D(a.valorEmRisco)), D(0));
      riscoDosBoletins = riscoDosBoletins.plus(doGrupo.some((a) => a.bloqueiaTotal) ? valorGrupo.abs() : Decimal.min(soma, valorGrupo.abs()));
      achados.push(...doGrupo);
    }

    const antes = acumulado;
    acumulado = acumulado.plus(valor);
    let riscoDoTeto = D(0);
    if (acumulado.gt(teto) && valor.gt(0)) {
      const excesso = acumulado.minus(Decimal.max(teto, antes));
      riscoDoTeto = excesso;
      achados.push({ codigo: 'TETO_EXCEDIDO', descricao: `Com este documento, o total cobrado chega a ${brl(acumulado)} e passa do teto do contrato, de ${brl(teto)}.`, valorEmRisco: money(excesso), bloqueiaTotal: false });
    }
    for (const trecho of eventos.naoInterpretado) {
      achados.push({ codigo: 'CLAUSULA_NAO_INTERPRETADA', descricao: `O contrato tem uma observação que uma pessoa precisa ler antes da decisão: "${trecho}"`, valorEmRisco: '0.00', bloqueiaTotal: false });
    }
    if (!achados.length) continue;

    const risco = Decimal.min(riscoDosBoletins.plus(riscoDoTeto), valor.abs());

    const base = {
      id: `${d.contrato.cd_contrato}:${miro}`, cdContrato: d.contrato.cd_contrato, cdRegional: d.contrato.cd_regional,
      nrDocMiro: miro, competencia, dtEmissao: emissao(entradas), valorLiquido: money(valor),
      valorEmRisco: money(risco), achados, memoria,
    };
    // só dados entram no retrato: reescrever um texto de alerta não pode invalidar decisões
    const boletins = d.medicoes.filter((m) => entradas.some((f) => f.id_boletim_ref === m.id_boletim));
    const dados = {
      id: base.id, valor: base.valorLiquido, risco: base.valorEmRisco,
      achados: achados.map((a) => [a.codigo, a.valorEmRisco]), entradas, boletins,
      precos: d.lpu.filter((p) => boletins.some((m) => m.cd_item_servico === p.cd_item_servico)),
      observacao: d.contrato.ds_obs_juridica, teto: money(teto),
    };
    excecoes.push({ ...base, fingerprint: createHash('sha256').update(JSON.stringify(dados)).digest('hex').slice(0, 16) });
  }
  return excecoes;
}
