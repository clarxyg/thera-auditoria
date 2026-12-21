'use client';
import { Box, Button, Flex, HStack, Input, NativeSelect, Spinner, Table, Text } from '@chakra-ui/react';
import { ColumnDef, flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, PaginationState, SortingState, useReactTable } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useMemo, useRef, useState } from 'react';
import NextLink from 'next/link';
import { familia, Iniciais, Ligacao, Pilula, rotuloAchado, Situacao } from './ui';
import type { Excecao } from '@/lib/api';
import { brl, data } from '@/lib/format';
import { useDebounce } from '@/lib/useDebounce';

const situacao = (e: Excecao) => (e.decisao === 'APROVAR' ? 'Confirmado' : e.decisao === 'REJEITAR' ? 'Rejeitado' : e.desatualizada ? 'Pendente: dados mudaram' : 'Pendente');
const TAMANHOS = [8, 25, 100];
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

// Busca, filtro, ordem e página de cada perfil, para "voltar" encontrar a lista como estava.
// Só é escrito em efeito (navegador); no servidor fica sempre vazio.
const lembrado = new Map<string, { ordem: SortingState; busca: string; soPendentes: boolean; pagina: PaginationState }>();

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

export function TabelaExcecoes({ lista, usuario }: { lista: Excecao[]; usuario: string }) {
  const [inicial] = useState(() => lembrado.get(usuario));
  const [ordem, setOrdem] = useState<SortingState>(inicial?.ordem ?? [{ id: 'risco', desc: true }]);
  const [busca, setBusca] = useState(inicial?.busca ?? '');
  const [soPendentes, setSoPendentes] = useState(inicial?.soPendentes ?? false);
  const buscaAplicada = useDebounce(busca); // o campo responde na hora; a tabela filtra 300 ms depois

  // array estável: um novo a cada render faz a tabela recalcular filtro e página sem parar
  const filtros = useMemo(() => (soPendentes ? [{ id: 'situacao', value: 'Pendente' }] : []), [soPendentes]);

  const t = useReactTable({
    data: lista,
    columns: colunas,
    state: { sorting: ordem, globalFilter: buscaAplicada, columnFilters: filtros },
    initialState: { pagination: inicial?.pagina ?? { pageIndex: 0, pageSize: TAMANHO_PAGINA } },
    onSortingChange: setOrdem,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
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
    lembrado.set(usuario, { ordem, busca, soPendentes, pagina: { pageIndex: atual, pageSize: tamanho } });
  }, [usuario, ordem, busca, soPendentes, atual, tamanho]);
  // a página lembrada pode ter deixado de existir (ex.: o último pendente dela foi decidido)
  useEffect(() => {
    if (total > 0 && atual >= total) t.setPageIndex(total - 1);
  }, [t, total, atual]);
  const limpar = () => { setBusca(''); setSoPendentes(false); };

  return (
    <Box mt="8">
      <Flex pb="4" align="center" justify="space-between" gap="3" wrap="wrap">
        <Text fontSize="sm" color="fg.muted" aria-live="polite">{t.getFilteredRowModel().rows.length} de {lista.length} alertas</Text>
        <Flex gap="3" wrap="wrap">
          <Box position="relative" w={{ base: 'full', md: '96' }}>
            <Input rounded="md" bg="bg.muted" borderColor="transparent" value={busca} onChange={(ev) => setBusca(ev.target.value)} placeholder="Buscar documento, contrato ou problema" aria-label="Buscar nos alertas" />
            {busca !== buscaAplicada && <Spinner size="sm" position="absolute" right="3" top="3" color="fg.muted" aria-label="Buscando" />}
          </Box>
          <Button rounded="md" bg={soPendentes ? 'gray.900' : 'transparent'} color={soPendentes ? 'white' : 'fg'} variant={soPendentes ? 'solid' : 'outline'}
            aria-pressed={soPendentes} onClick={() => setSoPendentes((v) => !v)}>
            Só pendentes
          </Button>
        </Flex>
      </Flex>
      <Table.ScrollArea ref={rolagem} borderWidth="1px" rounded="lg" maxH={virtual ? '70vh' : undefined} overflowY={virtual ? 'auto' : undefined}>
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
              {TAMANHOS.filter((n) => n < lista.length).map((n) => <option key={n} value={n}>{n}</option>)}
              <option value={lista.length}>Todas</option>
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
