'use client';
// Peças de layout em Chakra UI. As páginas (server components) só compõem estas peças,
// porque os componentes compostos do Chakra (Card.Root, Table.Root…) precisam de um limite 'use client'.
import { Alert, chakra, Menu, Portal, Badge, Box, Container, Flex, Heading, HStack, Link as ChakraLink, SimpleGrid, Text } from '@chakra-ui/react';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import type { Usuario } from '@/lib/api';
import { data, semQuebra } from '@/lib/format';

/* ---------- estrutura ---------- */

export function Shell({ usuario, children }: { usuario: Usuario | null; children: ReactNode }) {
  const noLogin = usePathname() === '/login';
  return (
    <Box minH="100vh">
      <Box as="header" bg="bg" borderBottomWidth="1px" position="sticky" top="0" zIndex="sticky">
        <Container maxW="8xl" py="3">
          <Flex justify="space-between" align="center" gap="4">
            <ChakraLink asChild _hover={{ textDecoration: 'none' }}>
              <NextLink href="/">
                <HStack gap="3">
                  <Flex boxSize="9" rounded="xl" bg="gray.900" color="white" align="center" justify="center" fontWeight="bold" aria-hidden>A</Flex>
                  <Box>
                    <Text fontWeight="semibold" lineHeight="1.2">Auditoria Contratual</Text>
                    <Text fontSize="xs" color="fg.muted" lineHeight="1.2">Cockpit de alertas</Text>
                  </Box>
                </HStack>
              </NextLink>
            </ChakraLink>
            {usuario && !noLogin && (
              <HStack gap="3">
                <Box textAlign="end" hideBelow="md">
                  <Text fontSize="sm" fontWeight="medium" lineHeight="1.2">{usuario.nome}</Text>
                  <Text fontSize="xs" color="fg.muted" lineHeight="1.2">{usuario.papel === 'ANALISTA' ? 'Analista' : 'Leitura'} · {usuario.regionais.join(', ')}</Text>
                </Box>
                <Menu.Root positioning={{ placement: 'bottom-end' }}>
                  <Menu.Trigger asChild>
                    <chakra.button type="button" aria-label={`Menu de ${usuario.nome}`} rounded="full" cursor="pointer" focusVisibleRing="outside" _hover={{ opacity: 0.8 }}>
                      <Iniciais texto={usuario.nome} />
                    </chakra.button>
                  </Menu.Trigger>
                  <Portal>
                    <Menu.Positioner>
                      <Menu.Content minW="48">
                        <Box px="2" py="1.5" hideFrom="md">
                          <Text fontSize="sm" fontWeight="medium">{usuario.nome}</Text>
                          <Text fontSize="xs" color="fg.muted">{usuario.regionais.join(', ')}</Text>
                        </Box>
                        <Menu.Item value="trocar" asChild cursor="pointer"><NextLink href="/login">Trocar perfil</NextLink></Menu.Item>
                      </Menu.Content>
                    </Menu.Positioner>
                  </Portal>
                </Menu.Root>
              </HStack>
            )}
          </Flex>
        </Container>
      </Box>
      {children}
    </Box>
  );
}

export function Pagina({ children }: { children: ReactNode }) {
  return <Container maxW="8xl" py="6" as="main">{children}</Container>;
}

/** Folha branca grande: a tela inteira vive nela, separada por espaço e linhas finas. */
export function Painel({ children }: { children: ReactNode }) {
  return <Box bg="bg" rounded="2xl" borderWidth="1px" p={{ base: 4, md: 8 }}>{children}</Box>;
}

export function Titulo({ children, sub, direita }: { children: ReactNode; sub?: ReactNode; direita?: ReactNode }) {
  return (
    <Flex mb="6" justify="space-between" align="flex-start" gap="4" wrap="wrap">
      <Box>
        <Heading as="h1" size="3xl" letterSpacing="-0.02em">{children}</Heading>
        {sub && <Text color="fg.muted" mt="1">{sub}</Text>}
      </Box>
      {direita}
    </Flex>
  );
}

export function Migalhas({ itens }: { itens: { rotulo: string; href?: string }[] }) {
  return (
    <HStack gap="2" fontSize="sm" color="fg.muted" mb="3" as="nav" aria-label="Você está em">
      {itens.map((i, k) => (
        <HStack key={k} gap="2">
          {k > 0 && <Text aria-hidden>/</Text>}
          {i.href ? <Ligacao href={i.href}>{i.rotulo}</Ligacao> : <Text color="fg" fontWeight="medium">{i.rotulo}</Text>}
        </HStack>
      ))}
    </HStack>
  );
}

export function Ligacao({ href, children }: { href: string; children: ReactNode }) {
  return <ChakraLink asChild colorPalette="teal" color="teal.fg" fontSize="sm" fontWeight="medium"><NextLink href={href}>{children}</NextLink></ChakraLink>;
}

export function Aviso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Alert.Root status="warning" mb="6" role="alert">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{titulo}</Alert.Title>
        <Alert.Description>{children}</Alert.Description>
      </Alert.Content>
    </Alert.Root>
  );
}

export function Cartao({ titulo, dica, children, mt = '0', maxW }: { titulo?: string; dica?: string; children: ReactNode; mt?: string; maxW?: string }) {
  return (
    <Box as="section" borderTopWidth="1px" pt="6" mt={mt === '0' ? '0' : '8'} minW="0" maxW={maxW}>
      {titulo && (
        <Box mb="4">
          <Heading as="h2" size="md">{titulo}</Heading>
          {dica && <Text fontSize="xs" color="fg.muted" mt="0.5">{dica}</Text>}
        </Box>
      )}
      {children}
    </Box>
  );
}

export function Grade({ colunas = 3, children, mt = '4' }: { colunas?: number; children: ReactNode; mt?: string }) {
  return <SimpleGrid columns={{ base: 1, lg: colunas }} gap="4" alignItems="start" mt={mt}>{children}</SimpleGrid>;
}

/* ---------- indicadores ---------- */

export function Numeros({ itens }: { itens: { rotulo: string; valor: string; risco?: boolean; nota?: string }[] }) {
  return (
    <Flex wrap="wrap" columnGap="12" rowGap="4">
      {itens.map((n) => (
        <Box key={n.rotulo}>
          <Text fontSize="sm" color="fg.muted">{n.rotulo}</Text>
          <Text fontSize="2xl" fontWeight="semibold" fontVariantNumeric="tabular-nums" color={n.risco ? 'red.600' : undefined}>{n.valor}</Text>
          {n.nota && <Text fontSize="xs" color="fg.muted">{n.nota}</Text>}
        </Box>
      ))}
    </Flex>
  );
}

/* ---------- etiquetas e avatar ---------- */

const ROTULOS: Record<string, string> = {
  FORA_DA_VIGENCIA: 'Fora do prazo do contrato', SERVICO_EM_SUSPENSAO: 'Serviço durante suspensão', APOS_DATA_DE_CORTE: 'Após o encerramento',
  SEM_PRECO_VIGENTE: 'Sem preço no contrato', PRECO_ACIMA_VIGENTE: 'Preço acima do contrato', QTD_ACIMA_MEDIDA: 'Quantidade além da medição',
  SEM_BOLETIM: 'Sem boletim de medição', ESTORNO_SEM_FATURA: 'Estorno maior que a cobrança', TETO_EXCEDIDO: 'Acima do teto do contrato',
  CLAUSULA_NAO_INTERPRETADA: 'Observação a conferir', SLA_ABAIXO_DA_META: 'SLA abaixo da meta',
};
export const rotuloAchado = (c: string) => {
  if (ROTULOS[c]) return ROTULOS[c];
  const t = c.replace(/_/g, ' ').toLowerCase();
  return t[0].toUpperCase() + t.slice(1);
};
// cor por família de achado: dinheiro (vermelho), documentação (laranja), vigência (roxo), SLA (azul)
export const familia = (c: string): string =>
  /PRECO|QTD|TETO/.test(c) ? 'red' : /BOLETIM|ESTORNO|FATURA/.test(c) ? 'orange' : /VIGENCIA|SUSPENSAO|CORTE/.test(c) ? 'purple' : /SLA|DEFLATOR/.test(c) ? 'blue' : 'gray';

export function Pilula({ cor, children, ponto }: { cor: string; children: ReactNode; ponto?: boolean }) {
  return (
    <Flex as="span" display="inline-flex" align="center" gap="1.5" fontSize="xs" fontWeight="medium" rounded="md" px="2.5" py="1" whiteSpace="nowrap" bg={`${cor}.subtle`} color={`${cor}.fg`}>
      {ponto && <Box as="span" boxSize="1.5" rounded="full" bg={`${cor}.solid`} aria-hidden />}
      {children}
    </Flex>
  );
}

export function Situacao({ decisao, mudou }: { decisao?: string | null; mudou?: boolean }) {
  if (mudou) return <Pilula ponto cor="purple">Dados mudaram</Pilula>;
  const v = decisao === 'APROVAR' ? 'Confirmado' : decisao === 'REJEITAR' ? 'Rejeitado' : 'Pendente';
  return <Pilula ponto cor={v === 'Pendente' ? 'orange' : v === 'Confirmado' ? 'green' : 'gray'}>{v}</Pilula>;
}

export function Iniciais({ texto }: { texto: string }) {
  return (
    <Flex boxSize="9" rounded="full" bg="blue.subtle" color="blue.fg" align="center" justify="center" fontSize="xs" fontWeight="semibold" flexShrink={0} aria-hidden>
      {texto.slice(0, 2).toUpperCase()}
    </Flex>
  );
}

export function Discreto({ children }: { children: ReactNode }) {
  return <Text color="fg.muted" fontSize="sm">{children}</Text>;
}

export function Risco({ children }: { children: ReactNode }) {
  return <Text as="span" color="red.600" fontWeight="semibold" fontVariantNumeric="tabular-nums">{children}</Text>;
}

/* ---------- workspace ---------- */

// Uma folha com colunas separadas por linhas finas, em vez de um cartão por coluna.
export function Folha({ children }: { children: ReactNode }) {
  return (
    <Box borderWidth="1px" rounded="lg" overflow="hidden" mt="8"
      css={{
        display: 'grid', gridTemplateColumns: '1fr',
        '& > section + section': { borderTop: '1px solid var(--chakra-colors-border)' },
        '@media (min-width: 62em)': {
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          '& > section + section': { borderTop: '0', borderInlineStart: '1px solid var(--chakra-colors-border)' },
        },
      }}>
      {children}
    </Box>
  );
}

export function Coluna({ titulo, dica, children }: { titulo: string; dica: string; children: ReactNode }) {
  return (
    <Box as="section" p="5" minW="0">
      <Heading as="h2" size="md">{titulo}</Heading>
      <Text fontSize="xs" color="fg.muted" mb="4">{dica}</Text>
      {children}
    </Box>
  );
}

type EventoDoTempo = { data: string; titulo: string; vigenteNaCompetencia: boolean };

/** Lista de cima para baixo: cada linha diz se valia na data do serviço, que entra na ordem como marco. */
export function LinhaDoTempo({ eventos, competencia }: { eventos: EventoDoTempo[]; competencia: string | null }) {
  const jaComecou = (e: EventoDoTempo) => !!competencia && (e.data < competencia || (e.data === competencia && e.vigenteNaCompetencia));
  const antes = competencia ? eventos.filter(jaComecou) : eventos;
  const depois = competencia ? eventos.filter((e) => !jaComecou(e)) : [];
  const evento = (e: EventoDoTempo, i: number, passou: boolean) => (
    <Marco key={`${passou}${i}`} quando={data(e.data)} ativo={e.vigenteNaCompetencia}
      estado={!competencia ? undefined : e.vigenteNaCompetencia ? 'Valia' : passou ? 'Já não valia' : 'Ainda não valia'}>
      {e.titulo}
    </Marco>
  );
  return (
    <Box as="ol" listStyleType="none" maxW="3xl" aria-label="Linha do tempo do contrato">
      {antes.map((e, i) => evento(e, i, true))}
      {competencia && <Marco quando={data(competencia)} servico>Serviço feito</Marco>}
      {depois.map((e, i) => evento(e, i, false))}
    </Box>
  );
}

function Marco({ quando, estado, ativo, servico, children }: { quando: string; estado?: string; ativo?: boolean; servico?: boolean; children: ReactNode }) {
  const cor = servico ? 'gray.900' : ativo ? 'teal.solid' : 'border.emphasized';
  return (
    <Flex as="li" gap="4" position="relative" py="2.5" px="3" rounded="md" bg={servico ? 'bg.muted' : undefined}
      css={{ '&:not(:last-of-type)::after': { content: '""', position: 'absolute', left: '17px', top: '26px', bottom: '-14px', width: '2px', background: 'var(--chakra-colors-border)' } }}>
      <Box boxSize="12px" mt="1" rounded="full" flexShrink={0} zIndex="1" bg={servico || ativo ? cor : 'bg'} borderWidth="2px" borderColor={cor} aria-hidden />
      <Flex flex="1" minW="0" columnGap="4" direction={{ base: 'column', md: 'row' }} fontSize="sm">
        <Text w="24" flexShrink={0} color="fg.muted" fontVariantNumeric="tabular-nums">{quando}</Text>
        <Text flex="1" minW="0" overflowWrap="anywhere" fontWeight={servico || ativo ? 'semibold' : 'normal'} color={servico || ativo ? 'fg' : 'fg.muted'}>{children}</Text>
        {estado && <Text flexShrink={0} color={ativo ? 'teal.fg' : 'fg.muted'} fontWeight={ativo ? 'semibold' : 'normal'}>{estado}</Text>}
      </Flex>
    </Flex>
  );
}

export function Achado({ codigo, descricao, valor }: { codigo: string; descricao: string; valor: string }) {
  const cor = familia(codigo);
  return (
    <Box borderLeftWidth="3px" borderLeftColor={`${cor}.solid`} pl="3" mb="3">
      <Flex justify="space-between" gap="3" align="baseline">
        <Text fontSize="sm" fontWeight="semibold">{rotuloAchado(codigo)}</Text>
        <Risco>{valor}</Risco>
      </Flex>
      <Text fontSize="sm" color="fg.muted">{descricao}</Text>
    </Box>
  );
}

export function Memoria({ linhas }: { linhas: string[] }) {
  return (
    <Box as="ol" listStyleType="none" m="0" p="0" borderTopWidth="1px">
      {linhas.map((l, i) => (
        <Box as="li" key={i} borderBottomWidth="1px" py="2" fontSize="sm" fontVariantNumeric="tabular-nums">{semQuebra(l)}</Box>
      ))}
    </Box>
  );
}

export function Citacao({ texto, fonte }: { texto: string; fonte: string }) {
  return (
    <Box mb="4">
      <Text fontFamily="serif" fontSize="md" lineHeight="1.65">“{texto}”</Text>
      <Text fontSize="xs" color="fg.muted" mt="1">{fonte}</Text>
    </Box>
  );
}
