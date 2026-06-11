import { redirect } from "next/navigation";

export default function CollaboratorsRedirect() {
  redirect("/settings/collaborators");
}
