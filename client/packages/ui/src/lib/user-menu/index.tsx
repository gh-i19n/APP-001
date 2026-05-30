'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { cn } from '../utils';

export interface UserMenuProperties {
  /** Full name shown in the menu and used to derive initials. */
  readonly name: string;
  /** Optional email shown under the name. */
  readonly email?: string;
  /** Pre-computed initials. Derived from `name` when omitted. */
  readonly initials?: string;
  /** Invoked when the user selects "Log out". */
  readonly onLogout: () => void;
  /** Extra classes merged onto the avatar trigger button. */
  readonly className?: string;
}

function deriveInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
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
  onLogout,
  className,
}: UserMenuProperties) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label="User menu"
          className={cn(
            'grid place-items-center w-7 h-7 rounded-full bg-accent-tint border border-rule text-accent-ink text-[10.5px] font-semibold cursor-pointer hover:bg-accent-ink/10 transition-[background] duration-160',
            className
          )}
          title={name}
          type="button"
        >
          {initials ?? deriveInitials(name)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col gap-0.5">
            <span className="text-[13px] font-medium text-ink">{name}</span>
            {email ? (
              <span className="text-[11.5px] text-ink-4 font-normal">
                {email}
              </span>
            ) : null}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-risk cursor-pointer"
          onSelect={() => onLogout()}
        >
          <Icon name="LogoutCurve" size={15} />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
