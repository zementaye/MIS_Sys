import { RepairLoader } from "@/components/RepairLoader";

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-stone-600">
      <RepairLoader message="Loading…" />
    </div>
  );
}
