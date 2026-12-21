'use client';
import { Box, Button, Heading, HStack, Text } from '@chakra-ui/react';
import { useState } from 'react';
import { Ligacao, Pagina } from './ui';

/** Tela de erro comum: o que houve no título, efeito e próximo passo no texto. */
export function Falha({ titulo, texto, codigo, repetivel, voltar }: {
  titulo: string; texto: string; codigo?: string; repetivel?: boolean; voltar?: boolean;
}) {
  const [repetindo, setRepetindo] = useState(false);
  // recarrega a página inteira: atualizar só o conteúdo às vezes deixava o erro preso na tela
  const repetir = () => { setRepetindo(true); window.location.reload(); };
  return (
    <Pagina>
      <Box bg="bg" borderWidth="1px" rounded="xl" maxW="xl" mx="auto" mt={{ base: 4, md: 16 }} p={{ base: 6, md: 8 }} role="alert">
        <Heading as="h1" size="xl" letterSpacing="-0.01em">{titulo.replace(/\.$/, '')}</Heading>
        <Text mt="3">{texto}</Text>
        {codigo && <Text fontSize="sm" color="fg.muted" mt="2">{codigo}</Text>}
        <HStack gap="5" mt="6">
          {repetivel && <Button colorPalette="teal" loading={repetindo} loadingText="Tentando…" onClick={repetir}>Tentar de novo</Button>}
          {voltar && <Ligacao href="/">Voltar para os alertas</Ligacao>}
        </HStack>
      </Box>
    </Pagina>
  );
}
