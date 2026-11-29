import type {
  PackageTeamMember,
  PackageTeamRole,
} from "@eventorch/api/contracts/coordination-commercial";
import type { EventTeamMemberResponse } from "@eventorch/api/contracts/corporate-planning";

export interface PackageMemberOption {
  readonly packageMemberId: string;
  readonly name: string;
  readonly responsibility: string;
  readonly role: PackageTeamRole;
}

/** Resolves selectable package responsibilities to accepted event-team users. */
function packageMemberOptions(
  packageTeam: readonly PackageTeamMember[],
  eventTeam: readonly EventTeamMemberResponse[],
  eligibleRoles: readonly PackageTeamRole[],
): readonly PackageMemberOption[] {
  return packageTeam.flatMap((packageMember) => {
    if (!eligibleRoles.includes(packageMember.role)) return [];
    const person = eventTeam.find(
      (member) => member.id === packageMember.teamMemberId,
    );
    if (!person?.userId) return [];
    return [
      {
        packageMemberId: packageMember.id,
        name: person.name,
        responsibility: packageMember.responsibility,
        role: packageMember.role,
      },
    ];
  });
}

/** Lists package members who may own tasks or prepare deliverables. */
export function packageExecutionOwners(
  packageTeam: readonly PackageTeamMember[],
  eventTeam: readonly EventTeamMemberResponse[],
): readonly PackageMemberOption[] {
  return packageMemberOptions(packageTeam, eventTeam, [
    "ACCOUNTABLE",
    "RESPONSIBLE",
    "CONTRIBUTOR",
  ]);
}

/** Lists package members with authority to coordinate an external service. */
export function packageServiceCoordinators(
  packageTeam: readonly PackageTeamMember[],
  eventTeam: readonly EventTeamMemberResponse[],
): readonly PackageMemberOption[] {
  return packageMemberOptions(packageTeam, eventTeam, [
    "ACCOUNTABLE",
    "RESPONSIBLE",
  ]);
}
