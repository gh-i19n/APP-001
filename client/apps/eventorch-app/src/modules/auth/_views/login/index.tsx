'use client'

import Link from 'next/link'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormProvider, useForm } from 'react-hook-form'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@eventorch/ui/components/alert'
import { Card, CardContent } from '@eventorch/ui/components/card'
import { FormField } from '@eventorch/ui/lib/inputs'
import { loginSchema, type LoginFormData } from '../../schemas'
import { LoginFormSchema } from '../../form-schemas'
import { AuthShell } from '../../components/auth-shell'
import { useLoginMutation } from '../../services/use-auth-service'
import { getAuthErrorMessage } from '../../services/auth-errors'
import { Field } from '@eventorch/ui/components/field'
import { MainButton } from '@eventorch/ui/lib/button'

export function Login() {
  const login = useLoginMutation()
  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const submitLogin = form.handleSubmit((payload) => {
    login.mutate(payload, {
      onError: (error) => {
        form.setError('root', { message: getAuthErrorMessage(error, 'login') })
      },
    })
  })
  const rootError = form.formState.errors.root?.message
  const sortedFields = Object.entries(LoginFormSchema.properties).sort(
    ([, a], [, b]) => a['x-order'] - b['x-order'],
  )

  return (
    <AuthShell>
      <div className='space-y-6'>
        <div>
          <div className='text-foreground-muted text-xs font-medium mb-2'>
            Workspace access
          </div>
          <h1 className='font-serif text-2xl font-medium tracking-tight text-foreground m-0'>
            Sign in
          </h1>
          <p className='text-foreground-muted text-sm mt-1.5 m-0'>
            Enter your credentials to continue to your organization.
          </p>
        </div>

        <Card className='border border-border-strong rounded-lg bg-surface'>
          <CardContent className='p-6'>
            <FormProvider {...form}>
              <form onSubmit={submitLogin} className='space-y-5'>
                {rootError ? (
                  <Alert variant='destructive'>
                    <AlertTitle>Unable to sign in</AlertTitle>
                    <AlertDescription>{rootError}</AlertDescription>
                  </Alert>
                ) : null}

                <Field className='space-y-4'>
                  {sortedFields.map(([name, field]) => (
                    <FormField
                      key={name}
                      name={name}
                      label={field['x-label']}
                      type={
                        field['x-source'].type === 'email'
                          ? 'email'
                          : 'password'
                      }
                      placeholder={field['x-description']}
                      showForgotPasswordLink={name === `password`}
                    />
                  ))}
                  <MainButton
                    size='lg'
                    variant='primary'
                    type='submit'
                    disabled={login.isPending}
                    className='mt-1 h-11 w-full text-sm'
                  >
                    {login.isPending ? (
                      <span className='inline-flex items-center gap-2'>
                        <span className='inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground' />
                        Signing in...
                      </span>
                    ) : (
                      'Sign in'
                    )}
                  </MainButton>
                </Field>
              </form>
            </FormProvider>
          </CardContent>
        </Card>

        <p className='text-center text-xs text-foreground-muted m-0'>
          No account?{' '}
          <Link
            href='/register'
            className='text-primary font-semibold underline-offset-4 hover:underline'
          >
            Create an organization
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
