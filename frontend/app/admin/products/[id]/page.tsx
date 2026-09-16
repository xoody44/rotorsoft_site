import { AdminShell } from "@/components/admin/AdminShell";
import { ProductForm } from "@/components/admin/ProductForm";

export default function EditProductPage({ params }: { params: { id: string } }) {
  return <AdminShell><ProductForm id={params.id} /></AdminShell>;
}