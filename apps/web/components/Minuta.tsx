'use client';
import { Alert, Box, Button, HStack, Skeleton, Stack, Text } from '@chakra-ui/react';
import { useCallback, useEffect, useState } from 'react';
import { Discreto } from './ui';
import { causaDoStatus, frase } from '@/lib/erros';

export function Minuta({ id }: { id: string }) {
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<'gerando' | 'pronto' | 'erro'>('gerando');

  const [motivo, setMotivo] = useState('');

  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch { /* sem permissão de área de transferência: o texto continua selecionável */ }
  };

  const gerar = useCallback(async (regerar = false) => {
    setTexto(''); setMotivo(''); setEstado('gerando');
    try {
      const res = await fetch(`/api/draft/${encodeURIComponent(id)}${regerar ? '?regerar=1' : ''}`, { method: 'POST' });
      if (!res.ok || !res.body) {
        setMotivo(frase(causaDoStatus(res.status), 'minuta', res.status));
        setEstado('erro');
        return;
      }
      const leitor = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { value, done } = await leitor.read();
        if (done) break;
        setTexto((t) => t + value);
      }
      setEstado('pronto');
    } catch { setMotivo('A conexão caiu no meio da geração. O texto abaixo pode estar incompleto: gere de novo.'); setEstado('erro'); }
  }, [id]);

  // o timeout evita a chamada dupla do StrictMode em desenvolvimento
  useEffect(() => { const t = setTimeout(() => gerar(), 0); return () => clearTimeout(t); }, [gerar]);

  return (
    <Box aria-live="polite" aria-busy={estado === 'gerando'}>
      {estado === 'gerando' && !texto && (
        <Stack gap="2" mb="2">
          <Skeleton height="4" /><Skeleton height="4" /><Skeleton height="4" w="70%" />
          <Discreto>A IA está escrevendo o rascunho… O valor e o cálculo já estão prontos.</Discreto>
        </Stack>
      )}
      {estado === 'erro' && <Alert.Root status="error" mb="2"><Alert.Indicator /><Alert.Title>{motivo}</Alert.Title></Alert.Root>}
      <Text fontFamily="serif" lineHeight="1.65" whiteSpace="pre-wrap" mb="3">{texto}</Text>
      {estado !== 'gerando' && (
        <HStack mb="2">
          {estado === 'pronto' && <Button type="button" size="sm" colorPalette="teal" variant="outline" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar texto'}</Button>}
          <Button type="button" size="sm" variant="ghost" onClick={() => gerar(estado === 'pronto')}>Regerar</Button>
        </HStack>
      )}
      <Discreto>Este texto não é enviado sozinho: copie e envie você, se quiser.</Discreto>
    </Box>
  );
}
