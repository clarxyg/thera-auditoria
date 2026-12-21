'use client';
import { Alert, Button, Field, RadioCard, Stack } from '@chakra-ui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, useTransition } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { entrar } from '@/lib/actions';
import { Login, loginSchema } from '@/lib/schemas';

const PERFIS: { id: Login['usuario']; nome: string; texto: string }[] = [
  { id: 'ana', nome: 'Ana', texto: 'Analista da Regional Sul: vê e decide' },
  { id: 'bruno', nome: 'Bruno', texto: 'Analista da Regional Sudeste: vê e decide' },
  { id: 'carla', nome: 'Carla', texto: 'Leitora do Sul e do Sudeste: só consulta' },
];

export function LoginForm() {
  const [erro, setErro] = useState('');
  const [enviando, iniciar] = useTransition();
  const { control, handleSubmit, formState: { errors } } = useForm<Login>({ resolver: zodResolver(loginSchema), defaultValues: { usuario: 'ana' } });
  return (
    // no sucesso a action redireciona e não devolve mensagem
    <form noValidate onSubmit={handleSubmit((d) => iniciar(async () => setErro((await entrar(d)) ?? '')))}>
      {erro && <Alert.Root status="error" mb="4" role="alert"><Alert.Indicator /><Alert.Title>{erro}</Alert.Title></Alert.Root>}
      <Field.Root invalid={!!errors.usuario} mb="6">
        <Controller control={control} name="usuario" render={({ field }) => (
          <RadioCard.Root w="full" colorPalette="teal" name={field.name} value={field.value} onValueChange={(v) => field.onChange(v.value)}>
            <RadioCard.Label srOnly>Perfil</RadioCard.Label>
            <Stack gap="3">
              {PERFIS.map((p) => (
                <RadioCard.Item key={p.id} value={p.id}>
                  <RadioCard.ItemHiddenInput onBlur={field.onBlur} />
                  <RadioCard.ItemControl>
                    <RadioCard.ItemContent>
                      <RadioCard.ItemText>{p.nome}</RadioCard.ItemText>
                      <RadioCard.ItemDescription>{p.texto}</RadioCard.ItemDescription>
                    </RadioCard.ItemContent>
                    <RadioCard.ItemIndicator />
                  </RadioCard.ItemControl>
                </RadioCard.Item>
              ))}
            </Stack>
          </RadioCard.Root>
        )} />
        <Field.ErrorText>{errors.usuario?.message}</Field.ErrorText>
      </Field.Root>
      <Button type="submit" w="full" size="lg" colorPalette="teal" loading={enviando} loadingText="Entrando…">Entrar</Button>
    </form>
  );
}
