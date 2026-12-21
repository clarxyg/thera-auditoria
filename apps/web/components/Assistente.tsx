'use client';
import { Alert, Box, Button, Field, HStack, Input, Text } from '@chakra-ui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { Cartao, Citacao } from './ui';
import { perguntar, Resposta } from '@/lib/actions';
import { Pergunta, perguntaSchema } from '@/lib/schemas';

export function Assistente({ contrato }: { contrato: string }) {
  const [r, setR] = useState<Resposta | null>(null);
  const [enviando, iniciar] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<Pergunta>({ resolver: zodResolver(perguntaSchema), defaultValues: { pergunta: '' } });
  return (
    <Cartao titulo="Ficou com dúvida? Pergunte ao contrato" mt="4">
      <form noValidate onSubmit={handleSubmit((d) => iniciar(async () => setR(await perguntar(contrato, d))))}>
        <HStack align="flex-start">
          <Field.Root invalid={!!errors.pergunta} flex="1">
            <Input placeholder="Ex.: o que vale durante a suspensão?" aria-label="Pergunta sobre o contrato" {...register('pergunta')} />
            <Field.ErrorText>{errors.pergunta?.message}</Field.ErrorText>
          </Field.Root>
          <Button type="submit" colorPalette="teal" loading={enviando} loadingText="Buscando…">Perguntar</Button>
        </HStack>
      </form>
      {r?.erro && <Alert.Root status="error" mt="3" role="alert"><Alert.Indicator /><Alert.Title>{r.erro}</Alert.Title></Alert.Root>}
      {r && !r.erro && (
        <Box aria-live="polite" mt="4">
          <Text mb="3">{r.resposta}</Text>
          {r.citacoes.map((c, i) => <Citacao key={i} texto={c.texto} fonte={c.arquivo} />)}
        </Box>
      )}
    </Cartao>
  );
}
