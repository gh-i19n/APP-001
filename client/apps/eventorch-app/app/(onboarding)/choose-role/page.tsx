import { redirect } from "next/navigation";

/** Legacy entry point: planner accounts now go straight to optional setup. */
export default function ChooseRolePage() {
  redirect("/setup");
}
