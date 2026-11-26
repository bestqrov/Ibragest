import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { Badge, Notice, Table, Td, Th } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { listUsers } from "@/lib/users";
import { UserForm } from "./UserForm";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string }> }) {
  await requirePermission("admin");
  const sp = await searchParams;
  const [{ lang, t }, users] = await Promise.all([getDict(), listUsers()]);
  const u = t.users;
  const edit = sp.edit ? users.find((x) => x.id === sp.edit) ?? null : null;
  return (
    <>
      <Topbar title={u.title} lang={lang} t={t} />
      <main className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_420px] lg:p-7">
        <div className="flex min-w-0 flex-col gap-4">
          {sp.saved && <Notice kind="ok">{t.common.saved}</Notice>}
          <section className="card overflow-hidden">
            <Table head={<><Th>{u.username}</Th><Th>{u.fullName}</Th><Th>{u.role}</Th><Th>{t.common.status}</Th><Th /></>}>
              {users.map((x) => (
                <tr key={x.id}>
                  <Td className="font-medium">{x.username}</Td><Td>{x.fullName}</Td>
                  <Td>{x.role === "admin" ? <Badge tone="blue">{u.admin}</Badge> : u.user}</Td>
                  <Td>{x.active ? <Badge tone="green">{t.parties.active}</Badge> : <Badge tone="slate">{t.parties.inactive}</Badge>}</Td>
                  <Td><Link href={`?edit=${x.id}`} className="text-brand-700 hover:underline">{t.common.edit}</Link></Td>
                </tr>
              ))}
            </Table>
          </section>
        </div>
        <UserForm key={edit?.id ?? "new"} t={t} user={edit} />
      </main>
    </>
  );
}
