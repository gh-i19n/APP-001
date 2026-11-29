import type { ReactNode } from "react";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";

interface AuthPageIntroProperties {
  /** Registry icon that orients the page, e.g. `Shield` for account recovery. */
  icon: AnyIconName;
  /** Short eyebrow naming the area, e.g. "Account recovery". */
  eyebrow: string;
  /** One sentence telling the user what this step does. */
  description: ReactNode;
}

/**
 * The eyebrow + one-line explanation that opens an auth form page (forgot
 * password, reset password). One component so every recovery screen opens the
 * same way and its styling changes in one place.
 */
export function AuthPageIntro({
  icon,
  eyebrow,
  description,
}: AuthPageIntroProperties) {
  return (
    <div>
      <div className="mb-2 inline-flex items-center gap-2 text-xs font-medium text-foreground-muted">
        <Icon name={icon} size={16} />
        {eyebrow}
      </div>
      <p className="m-0 mt-1.5 text-sm text-foreground-muted">{description}</p>
    </div>
  );
}
