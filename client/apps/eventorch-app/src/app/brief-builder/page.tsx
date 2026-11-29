import { BriefBuilder } from "@/features/brief-builder/components/brief-builder";

export const metadata = {
  title: "Brief Builder · Eventorch",
  description:
    "Describe your event and create an editable event brief. No account required.",
};
export default function BriefBuilderPage() {
  return <BriefBuilder key="new" />;
}
