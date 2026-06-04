export default function VendorDashboardPage() {
  return (
    <div className="max-w-[960px] mx-auto px-6 py-12">
      <div className="mb-10">
        <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">
          Your assignments
        </div>
        <h1 className="font-serif text-[36px] font-medium tracking-[-0.02em] text-ink m-0">
          Welcome back
        </h1>
        <p className="text-ink-3 text-[15px] leading-[1.6] mt-2 m-0 max-w-[480px]">
          View your active service assignments, confirm deliverables, and
          respond to planner requests from your vendor workspace.
        </p>
      </div>

      <div className="bg-eo-card border border-rule rounded-lg px-6 py-10 text-center">
        <p className="text-ink-4 text-[13.5px] m-0">
          Your service assignments will appear here once a planner has invited
          you to an event.
        </p>
      </div>
    </div>
  );
}
