'use client';
import { Box, Flex, SimpleGrid, Skeleton, SkeletonCircle, Stack } from '@chakra-ui/react';
import { Pagina, Painel } from './ui';

// Os esqueletos repetem o desenho da tela final, para nada "pular" quando os dados chegam.
const Caixa = ({ children, mt }: { children: React.ReactNode; mt?: string }) => (
  <Box borderWidth="1px" rounded="lg" p="5" mt={mt}>{children}</Box>
);
const Linhas = ({ n = 4 }: { n?: number }) => (
  <Stack gap="3">{Array.from({ length: n }, (_, i) => <Skeleton key={i} height="4" w={i === n - 1 ? '60%' : '100%'} />)}</Stack>
);
const Indicadores = ({ n }: { n: number }) => (
  <Caixa>
    <SimpleGrid columns={{ base: 1, md: n }} gap="6">
      {Array.from({ length: n }, (_, i) => <Box key={i}><Skeleton h="3" w="24" mb="3" /><Skeleton h="7" w="36" /></Box>)}
    </SimpleGrid>
  </Caixa>
);

export function EsqueletoLista() {
  return (
    <Pagina>
      <Painel>
      <Box role="status" aria-label="Carregando alertas">
        <Skeleton h="8" w="72" mb="3" /><Skeleton h="4" w="lg" maxW="100%" mb="6" />
        <Indicadores n={3} />
        <Caixa mt="6">
          <Skeleton h="10" mb="5" />
          <Stack gap="5">
            {Array.from({ length: 8 }, (_, i) => (
              <Flex key={i} align="center" gap="4"><SkeletonCircle size="9" /><Skeleton h="4" flex="1" /><Skeleton h="4" w="32" /><Skeleton h="4" w="24" /></Flex>
            ))}
          </Stack>
        </Caixa>
      </Box>
      </Painel>
    </Pagina>
  );
}

export function EsqueletoDetalhe() {
  return (
    <Pagina>
      <Painel>
      <Box role="status" aria-label="Carregando alerta">
        <Skeleton h="4" w="56" mb="3" /><Skeleton h="8" w="80" mb="2" /><Skeleton h="4" w="96" maxW="100%" mb="6" />
        <Caixa>
          <Flex justify="space-between" gap="8" wrap="wrap">
            <Box flex="1" minW="56"><Skeleton h="6" w="56" mb="3" /><Skeleton h="4" w="80%" /></Box>
            <Skeleton h="14" w="72" />
          </Flex>
        </Caixa>
        <Caixa mt="4">
          <SimpleGrid columns={{ base: 1, lg: 3 }} gap="10">
            {[0, 1, 2].map((i) => <Box key={i}><Skeleton h="5" w="44" mb="5" /><Linhas n={6} /></Box>)}
          </SimpleGrid>
        </Caixa>
        <Caixa mt="4"><Skeleton h="5" w="64" mb="5" /><Skeleton h="48" /></Caixa>
      </Box>
      </Painel>
    </Pagina>
  );
}
