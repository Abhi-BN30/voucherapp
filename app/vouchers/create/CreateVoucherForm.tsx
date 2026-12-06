"use client";

import VoucherForm from "@/components/VoucherForm";

type Props = {
  user: { userId: number; username: string; name: string };
  initialVoucher?: React.ComponentProps<typeof VoucherForm>["initialVoucher"];
};

export default function CreateVoucherForm({ user, initialVoucher }: Props) {
  return <VoucherForm user={user} mode="create" initialVoucher={initialVoucher} />;
}
