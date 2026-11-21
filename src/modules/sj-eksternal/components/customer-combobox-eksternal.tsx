"use client";

import { CustomerCombobox } from "@/modules/perjalanan/components/customer-combobox";
import type { CustomerOpsiEksternal } from "../queries";

// Wrapper tipis di atas CustomerCombobox dengan `showTarif={false}`
// sehingga tidak ada duplikasi 150 baris komponen combobox, namun tetap
// menjamin layar dokumen armada luar bersih dari angka kasbon internal.
export function CustomerComboboxEksternal({
  customers,
  value,
  onSelect,
  inputId,
}: {
  customers: CustomerOpsiEksternal[];
  value: string;
  onSelect: (id: string) => void;
  inputId?: string;
}) {
  return (
    <CustomerCombobox
      customers={customers}
      value={value}
      onSelect={onSelect}
      inputId={inputId}
      showTarif={false}
      placeholder="Cari & pilih customer tujuan..."
    />
  );
}
