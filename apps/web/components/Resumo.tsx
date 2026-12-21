'use client';
// Primeira coisa da tela: o que está errado e quanto, em linguagem de quem audita.
import { Box, Flex, Text } from '@chakra-ui/react';
import { familia, Pilula, rotuloAchado } from './ui';
import { brl, semQuebra } from '@/lib/format';

interface Item { codigo: string; descricao: string; valorEmRisco: string }

function Valor({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <Box>
      <Text fontSize="sm" color="fg.muted">{rotulo}</Text>
      <Text fontSize="2xl" fontWeight="semibold" color={destaque ? 'red.600' : undefined} lineHeight="1.3" fontVariantNumeric="tabular-nums">{valor}</Text>
    </Box>
  );
}

export function Resumo({ achados, faturado, emRisco, teto, saldo, saldoNaOrigem }: {
  achados: Item[]; faturado: string; emRisco: string; teto: string; saldo: string; saldoNaOrigem: string;
}) {
  return (
    <Box as="section" aria-label="Resumo do alerta">
      <Flex gap="12" rowGap="4" wrap="wrap" align="flex-end">
        <Valor rotulo="Valor questionado" valor={brl(emRisco)} destaque />
        <Valor rotulo="Valor cobrado" valor={brl(faturado)} />
        <Valor rotulo="Teto do contrato" valor={brl(teto)} />
      </Flex>
      <Text mt="2" fontSize="sm" color="fg.muted">
        {Number(saldo) < 0
          ? `O contrato já passou do teto em ${brl(String(-Number(saldo)))}.`
          : `Ainda restam ${brl(saldo)} do teto.`}
        {saldo !== saldoNaOrigem && ` No sistema de origem consta outro saldo: ${brl(saldoNaOrigem)}.`}
      </Text>
      <Box mt="6" borderWidth="1px" rounded="lg" overflow="hidden">
        <Flex hideBelow="md" bg="bg.muted" px="4" py="3" gap="4" fontSize="sm" fontWeight="medium" color="fg.muted">
          <Text w="64" flexShrink={0}>Problema</Text><Text>O que aconteceu</Text>
        </Flex>
        {achados.map((a, i) => (
          <Flex key={i} px="4" py="3" gap={{ base: 2, md: 4 }} direction={{ base: 'column', md: 'row' }} align="flex-start" borderTopWidth="1px">
            <Box w="64" flexShrink={0}><Pilula cor={familia(a.codigo)}>{rotuloAchado(a.codigo)}</Pilula></Box>
            <Text fontSize="sm" flex="1">{semQuebra(a.descricao)}</Text>
          </Flex>
        ))}
      </Box>
    </Box>
  );
}
