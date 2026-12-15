import { ManageDevicesView } from "@/app/(app)/devices/ManageDevicesView";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; status?: string; technician?: string; page?: string }>;
}) {
  return <ManageDevicesView searchParams={searchParams} basePath="/local/devices" site="Local" />;
}
