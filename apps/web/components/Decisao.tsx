'use client';
import { Alert, Box, Button, Field, Flex, HStack, NativeSelect, Text, Textarea } from '@chakra-ui/react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { ReactNode, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { Ligacao } from './ui';
import { decidir } from '@/lib/actions';
import { DecisaoEnviada, MOTIVOS, Rejeicao, rejeicaoSchema } from '@/lib/schemas';

/** Barra presa ao rodapé: a decisão fica sempre à mão enquanto se lê a evidência. */
export function BarraDecisao({ children }: { children: ReactNode }) {
  return (
    <Box as="section" aria-label="Decisão" position="sticky" bottom="3" zIndex="docked" mt="4" bg="bg" borderWidth="1px" borderColor="border.emphasized" rounded="xl" shadow="lg" px="5" py="4">
      {children}
    </Box>
  );
}

export function ProximoPendente({ href }: { href: string | null }) {
  return href ? <Ligacao href={href}>Ir para o próximo pendente</Ligacao> : <Ligacao href="/">Voltar para a lista</Ligacao>;
}

export function Decisao({ id, fingerprint }: { id: string; fingerprint: string }) {
  const [etapa, setEtapa] = useState<'perguntar' | 'procede' | 'nao-procede'>('perguntar');
  const [erro, setErro] = useState('');
  const [enviando, iniciar] = useTransition();
  const router = useRouter();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<Rejeicao>({
    resolver: zodResolver(rejeicaoSchema), mode: 'onTouched', defaultValues: { comentario: '' },
  });
  const enviar = (dados: DecisaoEnviada) => iniciar(async () => setErro(await decidir(id, fingerprint, dados)));
  const tamanho = watch('comentario').trim().length;
  const voltar = <Button type="button" variant="ghost" onClick={() => { setErro(''); setEtapa('perguntar'); }} disabled={enviando}>Cancelar</Button>;

  return (
    <BarraDecisao>
      <>
        {etapa === 'perguntar' && (
          <Flex key="perguntar" align="center" justify="space-between" gap="4" wrap="wrap">
            <Box>
              <Text fontWeight="semibold">Este alerta está certo?</Text>
              <Text fontSize="sm" color="fg.muted">Confira o cálculo e o contrato antes de responder.</Text>
            </Box>
            <HStack>
              <Button type="button" variant="outline" onClick={() => setEtapa('nao-procede')}>Não, está errado</Button>
              <Button type="button" colorPalette="teal" onClick={() => setEtapa('procede')}>Sim, está certo</Button>
            </HStack>
          </Flex>
        )}

        {etapa === 'procede' && (
          <Flex key="procede" align="center" justify="space-between" gap="4" wrap="wrap">
            <Box>
              <Text fontWeight="semibold">Confirmar este alerta?</Text>
              <Text fontSize="sm" color="fg.muted">A decisão fica gravada em seu nome e não pode ser desfeita. Nada é enviado ao fornecedor.</Text>
            </Box>
            <HStack>
              {voltar}
              <Button type="button" onClick={() => enviar({ decisao: 'APROVAR' })} colorPalette="teal" loading={enviando} loadingText="Gravando…" autoFocus>Confirmar alerta</Button>
            </HStack>
          </Flex>
        )}

        {etapa === 'nao-procede' && (
          <form key="nao-procede" noValidate onSubmit={handleSubmit((d) => enviar({ decisao: 'REJEITAR', ...d }))}>
            <Text fontWeight="semibold" mb="3">Por que este alerta está errado?</Text>
            <Flex gap="4" wrap="wrap" align="flex-start">
              <Field.Root required invalid={!!errors.motivo} w={{ base: '100%', md: '64' }}>
                <Field.Label>Motivo</Field.Label>
                <NativeSelect.Root>
                  <NativeSelect.Field placeholder="Selecione" autoFocus {...register('motivo')}>
                    {Object.entries(MOTIVOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
                <Field.ErrorText>{errors.motivo?.message}</Field.ErrorText>
              </Field.Root>
              <Field.Root required invalid={!!errors.comentario} flex="1" minW="64">
                <Field.Label>Explique o que está errado</Field.Label>
                <Textarea rows={2} {...register('comentario')} />
                <Field.ErrorText>{errors.comentario?.message}</Field.ErrorText>
                <Field.HelperText>{tamanho} de 1000 caracteres (mínimo 10)</Field.HelperText>
              </Field.Root>
            </Flex>
            <HStack justify="flex-end" mt="3">
              <Text fontSize="sm" color="fg.muted" mr="auto">A decisão não pode ser desfeita.</Text>
              {voltar}
              <Button type="submit" colorPalette="red" loading={enviando} loadingText="Gravando…">Rejeitar alerta</Button>
            </HStack>
          </form>
        )}

        {erro && (
          <Alert.Root status="error" mt="3" role="alert">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{erro}</Alert.Title>
              <Button type="button" size="xs" variant="outline" mt="2" alignSelf="start" onClick={() => router.refresh()}>Recarregar dados</Button>
            </Alert.Content>
          </Alert.Root>
        )}
      </>
    </BarraDecisao>
  );
}
