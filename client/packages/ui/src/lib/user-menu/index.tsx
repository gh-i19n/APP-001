'use client'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import type { AnyIconName } from '@eventorch/ui/lib/icons/types'
import { useTheme } from 'next-themes'
import { cn, formatInitials } from '../utils'
import { Avatar, AvatarFallback, AvatarImage } from '../../components/avatar'
import { Button } from '../../components/button'

export interface UserMenuLink {
  readonly label: string
  readonly href: string
  readonly icon?: AnyIconName
}

export interface UserMenuProperties {
  /** Full name shown in the menu and used to derive initials. */
  readonly name: string
  /** Optional email shown under the name. */
  readonly email?: string
  /** Pre-computed initials. Derived from `name` when omitted. */
  readonly initials?: string
  /** Optional profile image. Initials are shown when omitted or unavailable. */
  readonly avatarSrc?: string
  /** Invoked when the user selects "Log out". */
  readonly onLogout: () => void
  /** Optional navigation links rendered above the log-out action. */
  readonly links?: readonly UserMenuLink[]
  /** Extra classes merged onto the avatar trigger button. */
  readonly className?: string
  /** Show a theme toggle item in the dropdown. */
  readonly showThemeToggle?: boolean
}

/**
 * Editorial top-bar avatar/profile menu: an initials avatar that opens a
 * dropdown showing the signed-in user and a log-out action. Presentational —
 * the host wires session data and the logout handler via props.
 */
export function UserMenu({
  name,
  email,
  initials,
  avatarSrc,
  onLogout,
  links,
  className,
  showThemeToggle = false,
}: UserMenuProperties) {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={`Open user menu for ${name}`}
          className={cn(
            'size-8 rounded-full p-0 hover:bg-transparent focus-visible:ring-primary/40',
            className,
          )}
          size='icon'
          title={name}
          type='button'
          variant='ghost'
        >
          <Avatar className='size-8 border border-border bg-primary-subtle transition-[background,border-color] duration-160 hover:border-primary/30 hover:bg-primary/10'>
            {avatarSrc ? (
              <AvatarImage alt='' src={avatarSrc} />
            ) : (
              <AvatarImage src='https://github.com/shadcn.png' />
            )}
            <AvatarFallback className='bg-primary-subtle text-xs font-semibold text-primary'>
              {initials ?? formatInitials(name)}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-64'>
        <DropdownMenuLabel>
          <div className='flex flex-col gap-0.5'>
            <span className='text-xs font-medium text-foreground'>{name}</span>
            {email ? (
              <span className='text-xs text-foreground-muted font-normal'>
                {email}
              </span>
            ) : null}
          </div>
        </DropdownMenuLabel>
        {links && links.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            {links.map((link) => (
              <DropdownMenuItem
                key={link.href}
                asChild
                className='min-h-10 rounded-md px-3'
              >
                <a href={link.href} className='cursor-pointer'>
                  {link.icon ? <Icon name={link.icon} size={15} /> : null}
                  <span>{link.label}</span>
                </a>
              </DropdownMenuItem>
            ))}
          </>
        ) : null}
        {showThemeToggle ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className='min-h-10 cursor-pointer rounded-md px-3'
              onSelect={() =>
                setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
              }
            >
              <Icon
                name={resolvedTheme === 'dark' ? 'Sun' : 'Moon'}
                size={15}
              />
              <span>
                {resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
              </span>
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className='min-h-10 cursor-pointer rounded-md px-3 text-danger'
          onSelect={() => onLogout()}
        >
          <Icon name='LogoutCurve' size={15} />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
