'use client';
import { Alert, Box, Button, Flex, HStack, Input, NativeSelect, Spinner, Table, Text } from '@chakra-ui/react';
import { ColumnDef, flexRender, getCoreRowModel, PaginationState, SortingState, useReactTable } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useRef, useState } from 'react';
import NextLink from 'next/link';
import { familia, Iniciais, Ligacao, Pilula, rotuloAchado, Situacao } from './ui';
import type { Excecao, Lista } from '@/lib/api';
import { causaDoStatus, frase } from '@/lib/erros';
import { brl, data } from '@/lib/format';
import { useDebounce } from '@/lib/useDebounce';

const situacao = (e: Excecao) => (e.decisao === 'APROVAR' ? 'Confirmado' : e.decisao === 'REJEITAR' ? 'Rejeitado' : e.desatualizada ? 'Pendente: dados mudaram' : 'Pendente');
const TAMANHOS = [8, 25, 100, 200]; // 200 é o teto da API
const TAMANHO_PAGINA = TAMANHOS[0];
const VIRTUALIZAR_ACIMA_DE = 50; // abaixo disso o ganho não compensa
const ALTURA_LINHA = 61;

// 1 2 3 … 99, como na referência
function paginas(atual: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const set = new Set([0, total - 1, atual - 1, atual, atual + 1].filter((n) => n >= 0 && n < total));
  const ord = [...set].sort((x, y) => x - y);
  const out: (number | '…')[] = [];
  ord.forEach((n, i) => { if (i && n - ord[i - 1] > 1) out.push('…'); out.push(n); });
  return out;
}


type Estado = { ordem: SortingState; busca: string; soPendentes: boolean; pagina: PaginationState };
const PADRAO: Estado = { ordem: [{ id: 'risco', desc: true }], busca: '', soPendentes: false, pagina: { pageIndex: 0, pageSize: TAMANHO_PAGINA } };

/** O que o servidor precisa saber para devolver a página certa. */
const parametros = (e: Estado) => new URLSearchParams({
  busca: e.busca.trim(), pendentes: e.soPendentes ? '1' : '', ordem: e.ordem[0]?.id ?? 'risco', dir: e.ordem[0]?.desc === false ? 'asc' : 'desc',
  pagina: String(e.pagina.pageIndex + 1), tamanho: String(e.pagina.pageSize),
}).toString();

// Busca, filtro, ordem e página de cada perfil, para "voltar" encontrar a lista como estava.
// Só é escrito em efeito (navegador); no servidor fica sempre vazio.
const lembrado = new Map<string, Estado>();

const colunas: ColumnDef<Excecao>[] = [
  {
    id: 'documento', size: 20, header: 'Documento', accessorFn: (e) => `${e.nrDocMiro} ${e.cdContrato}`, // a busca lê este texto
    cell: ({ row: { original: e } }) => (
      <HStack gap="3">
        <Iniciais texto={e.cdRegional} />
        <Box>
          <Ligacao href={`/excecoes/${encodeURIComponent(e.id)}`}>{e.nrDocMiro}</Ligacao>
          <Text fontSize="xs" color="fg.muted">{e.cdContrato} · {e.cdRegional}</Text>
        </Box>
      </HStack>
    ),
  },
  { id: 'competencia', size: 13, header: 'Serviço em', accessorFn: (e) => e.competencia ?? '', cell: ({ row }) => data(row.original.competencia) },
  {
    id: 'achados', size: 22, header: 'Problema', enableSorting: false, accessorFn: (e) => e.achados.map((a) => rotuloAchado(a.codigo)).join(' '),
    // uma linha por alerta: o primeiro problema e quantos mais há (todos aparecem no detalhe e na busca)
    cell: ({ row }) => {
      const [primeiro, ...outros] = row.original.achados;
      return (
        <HStack gap="1.5">
          <Pilula cor={familia(primeiro.codigo)}>{rotuloAchado(primeiro.codigo)}</Pilula>
          {outros.length > 0 && <Text as="span" fontSize="xs" color="fg.muted" whiteSpace="nowrap" title={outros.map((a) => rotuloAchado(a.codigo)).join(', ')}>+{outros.length}</Text>}
        </HStack>
      );
    },
  },
  { id: 'faturado', size: 13, header: 'Cobrado', accessorFn: (e) => Number(e.valorLiquido), cell: ({ row }) => brl(row.original.valorLiquido), meta: { numerica: true } },
  {
    id: 'risco', size: 14, header: 'Questionado', accessorFn: (e) => Number(e.valorEmRisco), meta: { numerica: true },
    cell: ({ row }) => <Text as="span" color="red.600" fontWeight="medium">{brl(row.original.valorEmRisco)}</Text>,
  },
  {
    id: 'situacao', size: 11, header: 'Situação', accessorFn: situacao,
    cell: ({ row }) => <Situacao decisao={row.original.decisao} mudou={row.original.desatualizada} />,
  },
  {
    id: 'abrir', size: 7, header: '', enableSorting: false,
    cell: ({ row: { original: e } }) => <Button asChild size="xs" variant="outline" rounded="md"><NextLink href={`/excecoes/${encodeURIComponent(e.id)}`}>Abrir</NextLink></Button>,
  },
];

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> { numerica?: boolean }
}

export function TabelaExcecoes({ inicial, usuario }: { inicial: Lista; usuario: string }) {
  const [guardado] = useState(() => lembrado.get(usuario) ?? PADRAO);
  const [ordem, setOrdem] = useState(guardado.ordem);
  const [busca, setBusca] = useState(guardado.busca);
  const [soPendentes, setSoPendentes] = useState(guardado.soPendentes);
  const [pagina, setPagina] = useState(guardado.pagina);
  const buscaAplicada = useDebounce(busca); // o campo responde na hora; o servidor é consultado 300 ms depois

  // o servidor já mandou a primeira página; o resto vem sob demanda
  const consulta = parametros({ ordem, busca: buscaAplicada, soPendentes, pagina });
  const [resposta, setResposta] = useState({ consulta: parametros(PADRAO), lista: inicial });
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const carregando = resposta.consulta !== consulta && !erro;

  useEffect(() => {
    setErro('');
    if (resposta.consulta === consulta) return;
    const cancelar = new AbortController(); // resposta de um pedido velho não sobrescreve a do novo
    fetch(`/api/alertas?${consulta}`, { signal: cancelar.signal }).then(async (res) => {
      if (res.status === 401) window.location.assign('/login');
      else if (!res.ok) setErro(frase(causaDoStatus(res.status), 'lista', res.status));
      else setResposta({ consulta, lista: await res.json() });
    }).catch((e) => { if (e.name !== 'AbortError') setErro(frase('conexao', 'lista')); });
    return () => cancelar.abort();
    // resposta.consulta fica de fora: a chegada da resposta não deve disparar outro pedido
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consulta, tentativa]);

  const { itens: alertas, total: encontrados, resumo } = resposta.lista;
  // mudar busca, filtro ou ordem volta para a primeira página
  const doInicio = () => setPagina((p) => (p.pageIndex ? { ...p, pageIndex: 0 } : p));

  const t = useReactTable({
    data: alertas,
    columns: colunas,
    state: { sorting: ordem, pagination: pagina },
    manualSorting: true,
    manualPagination: true,
    rowCount: encontrados,
    onSortingChange: (v) => { setOrdem(v); doInicio(); },
    onPaginationChange: setPagina,
    getCoreRowModel: getCoreRowModel(),
  });
  const linhas = t.getRowModel().rows;
  const virtual = linhas.length > VIRTUALIZAR_ACIMA_DE;
  const rolagem = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({
    count: linhas.length, enabled: virtual, overscan: 8,
    getScrollElement: () => rolagem.current, estimateSize: () => ALTURA_LINHA,
  });
  const itens = virtual ? v.getVirtualItems() : [];
  // linhas vazias acima e abaixo mantêm a barra de rolagem do tamanho da lista toda
  const antes = itens[0]?.start ?? 0;
  const depois = itens.length ? v.getTotalSize() - itens[itens.length - 1].end : 0;
  const visiveis = virtual ? itens.map((i) => ({ linha: linhas[i.index], indice: i.index })) : linhas.map((linha, indice) => ({ linha, indice }));
  const tamanho = t.getState().pagination.pageSize;
  const atual = t.getState().pagination.pageIndex;
  const total = t.getPageCount();

  useEffect(() => {
    lembrado.set(usuario, { ordem, busca, soPendentes, pagina });
  }, [usuario, ordem, busca, soPendentes, pagina]);
  // a página lembrada pode ter deixado de existir (ex.: o último pendente dela foi decidido)
  useEffect(() => {
    if (!carregando && total > 0 && atual >= total) setPagina((p) => ({ ...p, pageIndex: total - 1 }));
  }, [carregando, total, atual]);
  const limpar = () => { setBusca(''); setSoPendentes(false); doInicio(); };

  return (
    <Box mt="8">
      <Flex pb="4" align="center" justify="space-between" gap="3" wrap="wrap">
        <Text fontSize="sm" color="fg.muted" aria-live="polite">{encontrados} de {resumo.total} alertas</Text>
        <Flex gap="3" wrap="wrap">
          <Box position="relative" w={{ base: 'full', md: '96' }}>
            <Input rounded="md" bg="bg.muted" borderColor="transparent" value={busca} onChange={(ev) => { setBusca(ev.target.value); doInicio(); }} placeholder="Buscar documento, contrato ou problema" aria-label="Buscar nos alertas" />
            {(busca !== buscaAplicada || carregando) && <Spinner size="sm" position="absolute" right="3" top="3" color="fg.muted" aria-label="Buscando" />}
          </Box>
          <Button rounded="md" bg={soPendentes ? 'gray.900' : 'transparent'} color={soPendentes ? 'white' : 'fg'} variant={soPendentes ? 'solid' : 'outline'}
            aria-pressed={soPendentes} onClick={() => { setSoPendentes((v) => !v); doInicio(); }}>
            Só pendentes
          </Button>
        </Flex>
      </Flex>
      {erro && (
        <Alert.Root status="error" mb="4" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{erro}</Alert.Title>
            <Button size="xs" variant="outline" mt="2" alignSelf="start" onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</Button>
          </Alert.Content>
        </Alert.Root>
      )}
      <Table.ScrollArea aria-busy={carregando} opacity={carregando ? 0.6 : 1} ref={rolagem} borderWidth="1px" rounded="lg" maxH={virtual ? '70vh' : undefined} overflowY={virtual ? 'auto' : undefined}>
        <Table.Root size="md" stickyHeader={virtual} tableLayout="fixed" minW="960px" aria-rowcount={linhas.length + 1} css={{ '& td, & th': { borderColor: 'var(--chakra-colors-border-muted)' } }}>
          <Table.Header>
            {t.getHeaderGroups().map((g) => (
              <Table.Row key={g.id} bg="bg.muted">
                {g.headers.map((h) => {
                  const num = h.column.columnDef.meta?.numerica;
                  const ord = h.column.getIsSorted();
                  return (
                    <Table.ColumnHeader key={h.id} px="4" py="3" w={`${h.column.getSize()}%`} textAlign={num ? 'end' : 'start'} color="fg.muted" fontWeight="medium" fontSize="sm"
                      aria-sort={ord === 'asc' ? 'ascending' : ord === 'desc' ? 'descending' : 'none'}>
                      {h.column.getCanSort() ? (
                        <Button variant="plain" size="sm" fontWeight="inherit" color="inherit" px="0" onClick={h.column.getToggleSortingHandler()}>
                          {flexRender(h.column.columnDef.header, h.getContext())}{ord === 'asc' ? ' ↑' : ord === 'desc' ? ' ↓' : ''}
                        </Button>
                      ) : flexRender(h.column.columnDef.header, h.getContext())}
                    </Table.ColumnHeader>
                  );
                })}
              </Table.Row>
            ))}
          </Table.Header>
          <Table.Body>
            {antes > 0 && <tr aria-hidden><td colSpan={colunas.length} style={{ height: antes, padding: 0 }} /></tr>}
            {visiveis.map(({ linha: r, indice }) => (
              <Table.Row key={r.id} data-index={indice} ref={virtual ? v.measureElement : undefined} aria-rowindex={indice + 2} bg="transparent" _hover={{ bg: 'bg.muted' }}>
                {r.getVisibleCells().map((c) => (
                  <Table.Cell key={c.id} px="4" py="2.5" textAlign={c.column.columnDef.meta?.numerica ? 'end' : 'start'} fontVariantNumeric="tabular-nums" verticalAlign="middle">
                    {flexRender(c.column.columnDef.cell, c.getContext())}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))}
            {depois > 0 && <tr aria-hidden><td colSpan={colunas.length} style={{ height: depois, padding: 0 }} /></tr>}
            {linhas.length === 0 && (
              <Table.Row><Table.Cell colSpan={colunas.length} px="6">
                <Text color="fg.muted">Nenhum alerta encontrado com {busca ? `"${busca}"` : 'esse filtro'}{busca && soPendentes ? ' entre os pendentes' : ''}.</Text>
                <Button size="sm" variant="outline" mt="3" onClick={limpar}>Limpar busca e filtro</Button>
              </Table.Cell></Table.Row>
            )}
          </Table.Body>
        </Table.Root>
      </Table.ScrollArea>
      <Flex pt="4" align="center" justify="space-between" gap="4" wrap="wrap">
        <HStack gap="2">
          <Text fontSize="sm" color="fg.muted">Mostrar</Text>
          <NativeSelect.Root size="sm" w="24">
            <NativeSelect.Field aria-label="Linhas por página" value={tamanho} onChange={(ev) => t.setPageSize(Number(ev.target.value))}>
              {TAMANHOS.map((n) => <option key={n} value={n}>{n}</option>)}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
          <Text fontSize="sm" color="fg.muted">por página</Text>
        </HStack>
        {total > 1 && (
          <HStack as="nav" aria-label="Paginação" gap="1">
          <Button variant="ghost" size="sm" onClick={() => t.previousPage()} disabled={!t.getCanPreviousPage()} aria-label="Página anterior">‹</Button>
            {paginas(atual, total).map((n, i) => n === '…'
              ? <Text key={`e${i}`} px="2" color="fg.muted">…</Text>
              : (
                <Button key={n} size="sm" rounded="md" minW="9" variant={n === atual ? 'solid' : 'outline'} colorPalette="gray"
                  aria-current={n === atual ? 'page' : undefined} onClick={() => t.setPageIndex(n)}>{n + 1}</Button>
              ))}
          <Button variant="ghost" size="sm" onClick={() => t.nextPage()} disabled={!t.getCanNextPage()} aria-label="Próxima página">›</Button>
          </HStack>
        )}
      </Flex>
    </Box>
  );
}
