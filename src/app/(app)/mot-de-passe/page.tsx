import { requireSession } from "@/lib/auth";
import { PasswordForm } from "./PasswordForm";

export default async function PasswordPage() {
  await requireSession();
  return <main className="flex flex-1 items-start justify-center p-5 lg:p-10"><PasswordForm /></main>;
}
